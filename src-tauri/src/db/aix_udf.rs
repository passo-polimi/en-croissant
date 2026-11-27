use std::{
    collections::HashMap,
    str::FromStr,
    sync::{Arc, Mutex},
};

use aix_chess_compression::{CompressionLevel, Decode, Decoder, EncodedGame};
use duckdb::{
    core::{DataChunkHandle, Inserter, LogicalTypeHandle, LogicalTypeId},
    ffi::duckdb_string_t,
    types::DuckString,
    vscalar::{ScalarFunctionSignature, VScalar},
    vtab::arrow::WritableVector,
    Connection, DuckdbConnectionManager,
};
use serde::Deserialize;
use shakmaty::{
    fen::Fen as ShakmatyFen,
    san::San,
    uci::UciMove,
    Board, CastlingMode, CastlingSide, Chess, Color, FromSetup, Move, Position, Role, Square,
};

const INITIAL_FEN: &str = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const SECOND_RANK: u64 = 0x0000_0000_0000_ff00;
const SEVENTH_RANK: u64 = 0x00ff_0000_0000_0000;

#[derive(Clone, Copy, Debug)]
struct ParsedTargetFen {
    white: u64,
    black: u64,
    king: u64,
    queen: u64,
    rook: u64,
    bishop: u64,
    knight: u64,
    pawn: u64,
    white_to_move: bool,
    castling_rights: u64,
    ep_square: i8,
    pawn_home: u16,
}

impl ParsedTargetFen {
    fn parse(fen: &str) -> Result<Self, String> {
        let parsed = ShakmatyFen::from_ascii(fen.as_bytes()).map_err(|e| format!("invalid fen: {e}"))?;
        let setup = parsed.as_setup();
        let castling_mode = CastlingMode::detect(setup);
        let position: Chess = Chess::from_setup(setup.clone(), castling_mode)
            .map_err(|e| format!("invalid fen setup: {e}"))?;
        let board = position.board();
        let white = board.white().0;
        let black = board.black().0;
        let pawn = board.pawns().0;
        let white_pawns = pawn & white;
        let black_pawns = pawn & black;
        let second = ((white_pawns & SECOND_RANK) >> 8) as u8;
        let seventh = ((black_pawns & SEVENTH_RANK) >> 48) as u8;

        Ok(Self {
            white,
            black,
            king: board.kings().0,
            queen: board.queens().0,
            rook: board.rooks().0,
            bishop: board.bishops().0,
            knight: board.knights().0,
            pawn,
            white_to_move: position.turn() == Color::White,
            castling_rights: position.castles().castling_rights().0,
            ep_square: position
                .legal_ep_square()
                .map(|sq| sq.to_u32() as i8)
                .unwrap_or(-1),
            pawn_home: u16::from(second) | (u16::from(seventh) << 8),
        })
    }

    #[inline]
    fn matches_position(&self, position: &Chess) -> bool {
        let board = position.board();
        board.white().0 == self.white
            && board.black().0 == self.black
            && board.kings().0 == self.king
            && board.queens().0 == self.queen
            && board.rooks().0 == self.rook
            && board.bishops().0 == self.bishop
            && board.knights().0 == self.knight
            && board.pawns().0 == self.pawn
            && (position.turn() == Color::White) == self.white_to_move
            && position.castles().castling_rights().0 == self.castling_rights
            && position
                .legal_ep_square()
                .map(|sq| sq.to_u32() as i8)
                .unwrap_or(-1)
                == self.ep_square
    }
}

#[derive(Clone, Copy)]
struct Subfen {
    white: u64,
    black: u64,
    king: u64,
    queen: u64,
    rook: u64,
    bishop: u64,
    knight: u64,
    pawn: u64,
}

impl Subfen {
    fn from_board(board: &Board) -> Self {
        Self {
            white: board.white().0,
            black: board.black().0,
            king: board.kings().0,
            queen: board.queens().0,
            rook: board.rooks().0,
            bishop: board.bishops().0,
            knight: board.knights().0,
            pawn: board.pawns().0,
        }
    }

    fn parse(s: &str) -> Result<Self, String> {
        let board = Board::from_ascii_board_fen(s.as_bytes())
            .map_err(|e| format!("invalid sub-fen '{s}': {e}"))?;
        Ok(Self::from_board(&board))
    }

    #[inline]
    fn matches_board(&self, board: &Board) -> bool {
        (board.white().0 & self.white) == self.white
            && (board.black().0 & self.black) == self.black
            && (board.kings().0 & self.king) == self.king
            && (board.queens().0 & self.queen) == self.queen
            && (board.rooks().0 & self.rook) == self.rook
            && (board.bishops().0 & self.bishop) == self.bishop
            && (board.knights().0 & self.knight) == self.knight
            && (board.pawns().0 & self.pawn) == self.pawn
    }
}

#[inline]
fn get_pawn_home(board: &Board) -> u16 {
    let white_pawns = (board.pawns() & board.white()).0;
    let black_pawns = (board.pawns() & board.black()).0;
    let second = ((white_pawns & SECOND_RANK) >> 8) as u8;
    let seventh = ((black_pawns & SEVENTH_RANK) >> 48) as u8;
    u16::from(second) | (u16::from(seventh) << 8)
}

#[inline]
fn is_end_reachable(end: u16, pos: u16) -> bool {
    end & !pos == 0
}

fn parse_chess_from_fen(fen: &str) -> Result<Chess, String> {
    let parsed = ShakmatyFen::from_ascii(fen.as_bytes()).map_err(|e| format!("invalid fen: {e}"))?;
    let setup = parsed.as_setup();
    let castling_mode = CastlingMode::detect(setup);
    Chess::from_setup(setup.clone(), castling_mode).map_err(|e| format!("invalid fen setup: {e}"))
}

fn normalize_initial_fen(raw: Option<&str>) -> Option<&str> {
    raw.filter(|fen| !fen.is_empty() && *fen != INITIAL_FEN)
}

fn initial_position_for_matching(
    encoded: &EncodedGame<'_>,
    initial_fen: Option<&str>,
) -> Result<Chess, String> {
    if encoded.compression_level() != CompressionLevel::Low {
        return Ok(Chess::new());
    }
    match normalize_initial_fen(initial_fen) {
        Some(fen) => parse_chess_from_fen(fen),
        None => Ok(Chess::new()),
    }
}

fn matches_fen_eval(
    target: &ParsedTargetFen,
    game: &[u8],
    initial_fen: Option<&str>,
) -> Result<bool, String> {
    let encoded = EncodedGame::from_bytes(game).map_err(|e| e.to_string())?;
    let norm_initial = normalize_initial_fen(initial_fen);
    let initial_pos = initial_position_for_matching(&encoded, norm_initial)?;
    if target.matches_position(&initial_pos) {
        return Ok(true);
    }

    let mut decoder = Decoder::new_with_initial_fen(&encoded, norm_initial)
        .map_err(|_| "failed to initialize game decoder".to_string())?;

    while let Some(res) = decoder.next_position() {
        let pos = res.map_err(|_| "failed to decode game position".to_string())?;
        if !is_end_reachable(target.pawn_home, get_pawn_home(pos.board())) {
            return Ok(false);
        }
        if target.matches_position(pos) {
            return Ok(true);
        }
    }

    Ok(false)
}

fn next_move_at_fen_eval(
    target: &ParsedTargetFen,
    game: &[u8],
    initial_fen: Option<&str>,
) -> Result<Option<String>, String> {
    let encoded = EncodedGame::from_bytes(game).map_err(|e| e.to_string())?;
    let norm_initial = normalize_initial_fen(initial_fen);
    let initial_pos = initial_position_for_matching(&encoded, norm_initial)?;
    let mut decoder = Decoder::new_with_initial_fen(&encoded, norm_initial)
        .map_err(|_| "failed to initialize game decoder".to_string())?;

    if target.matches_position(&initial_pos) {
        return match decoder.next_move() {
            Some(Ok(mv)) => Ok(Some(UciMove::from_standard(mv).to_string())),
            Some(Err(_)) => Err("failed to decode next move".to_string()),
            None => Ok(Some("*".to_string())),
        };
    }

    let mut matched = false;
    while let Some(res) = decoder.next_move_and_position() {
        let (_mv, pos) = res.map_err(|_| "failed to decode game move".to_string())?;
        if !is_end_reachable(target.pawn_home, get_pawn_home(pos.board())) {
            return Ok(None);
        }
        if target.matches_position(pos) {
            matched = true;
            break;
        }
    }

    if !matched {
        return Ok(None);
    }

    match decoder.next_move() {
        Some(Ok(next_mv)) => Ok(Some(UciMove::from_standard(next_mv).to_string())),
        Some(Err(_)) => Err("failed to decode next move".to_string()),
        None => Ok(Some("*".to_string())),
    }
}

type FenCache = Arc<Mutex<HashMap<String, ParsedTargetFen>>>;

fn get_cached_fen(cache: &FenCache, fen: &str) -> Result<ParsedTargetFen, String> {
    {
        let guard = cache.lock().map_err(|_| "fen cache poisoned".to_string())?;
        if let Some(parsed) = guard.get(fen) {
            return Ok(*parsed);
        }
    }
    let parsed = ParsedTargetFen::parse(fen)?;
    let mut guard = cache.lock().map_err(|_| "fen cache poisoned".to_string())?;
    guard.insert(fen.to_string(), parsed);
    Ok(parsed)
}

#[derive(Default)]
struct MatchesFenScalar;

impl VScalar for MatchesFenScalar {
    type State = FenCache;

    fn invoke(
        state: &Self::State,
        input: &mut DataChunkHandle,
        output: &mut dyn WritableVector,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let len = input.len();
        let has_initial_fen = input.num_columns() == 3;
        let games_vec = input.flat_vector(0);
        let target_vec = input.flat_vector(1);
        let initial_vec = has_initial_fen.then(|| input.flat_vector(2));

        let games = unsafe { games_vec.as_slice_with_len::<duckdb_string_t>(len) };
        let targets = unsafe { target_vec.as_slice_with_len::<duckdb_string_t>(len) };
        let initials = initial_vec
            .as_ref()
            .map(|v| unsafe { v.as_slice_with_len::<duckdb_string_t>(len) });

        let mut out_vec = output.flat_vector();
        let mut null_rows = Vec::new();
        {
            let out_slice = unsafe { out_vec.as_mut_slice_with_len::<bool>(len) };

            for row in 0..len {
                let row_u64 = row as u64;
                if games_vec.row_is_null(row_u64) || target_vec.row_is_null(row_u64) {
                    null_rows.push(row);
                    continue;
                }

                let mut game_ptr = games[row];
                let mut target_ptr = targets[row];
                let game_bytes = DuckString::new(&mut game_ptr).as_bytes();
                let target_str = DuckString::new(&mut target_ptr).as_str();
                let parsed_target = get_cached_fen(state, target_str.as_ref())?;

                let mut initial_ptr;
                let initial_cow = match (&initial_vec, &initials) {
                    (Some(iv), Some(islice)) if !iv.row_is_null(row_u64) => {
                        initial_ptr = islice[row];
                        Some(DuckString::new(&mut initial_ptr).as_str())
                    }
                    _ => None,
                };

                out_slice[row] = matches_fen_eval(
                    &parsed_target,
                    game_bytes,
                    initial_cow.as_deref(),
                )?;
            }
        }
        for row in null_rows {
            out_vec.set_null(row);
        }

        Ok(())
    }

    fn signatures() -> Vec<ScalarFunctionSignature> {
        vec![
            ScalarFunctionSignature::exact(
                vec![
                    LogicalTypeHandle::from(LogicalTypeId::Blob),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                ],
                LogicalTypeHandle::from(LogicalTypeId::Boolean),
            ),
            ScalarFunctionSignature::exact(
                vec![
                    LogicalTypeHandle::from(LogicalTypeId::Blob),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                ],
                LogicalTypeHandle::from(LogicalTypeId::Boolean),
            ),
        ]
    }
}

#[derive(Default)]
struct NextMoveAtFenScalar;

impl VScalar for NextMoveAtFenScalar {
    type State = FenCache;

    fn invoke(
        state: &Self::State,
        input: &mut DataChunkHandle,
        output: &mut dyn WritableVector,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let len = input.len();
        let has_initial_fen = input.num_columns() == 3;
        let games_vec = input.flat_vector(0);
        let target_vec = input.flat_vector(1);
        let initial_vec = has_initial_fen.then(|| input.flat_vector(2));

        let games = unsafe { games_vec.as_slice_with_len::<duckdb_string_t>(len) };
        let targets = unsafe { target_vec.as_slice_with_len::<duckdb_string_t>(len) };
        let initials = initial_vec
            .as_ref()
            .map(|v| unsafe { v.as_slice_with_len::<duckdb_string_t>(len) });

        let mut out_vec = output.flat_vector();

        for row in 0..len {
            let row_u64 = row as u64;
            if games_vec.row_is_null(row_u64) || target_vec.row_is_null(row_u64) {
                out_vec.set_null(row);
                continue;
            }

            let mut game_ptr = games[row];
            let mut target_ptr = targets[row];
            let game_bytes = DuckString::new(&mut game_ptr).as_bytes();
            let target_str = DuckString::new(&mut target_ptr).as_str();
            let parsed_target = get_cached_fen(state, target_str.as_ref())?;

            let mut initial_ptr;
            let initial_cow = match (&initial_vec, &initials) {
                (Some(iv), Some(islice)) if !iv.row_is_null(row_u64) => {
                    initial_ptr = islice[row];
                    Some(DuckString::new(&mut initial_ptr).as_str())
                }
                _ => None,
            };

            match next_move_at_fen_eval(&parsed_target, game_bytes, initial_cow.as_deref())? {
                Some(mv) => out_vec.insert(row, mv.as_str()),
                None => out_vec.set_null(row),
            }
        }

        Ok(())
    }

    fn signatures() -> Vec<ScalarFunctionSignature> {
        vec![
            ScalarFunctionSignature::exact(
                vec![
                    LogicalTypeHandle::from(LogicalTypeId::Blob),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                ],
                LogicalTypeHandle::from(LogicalTypeId::Varchar),
            ),
            ScalarFunctionSignature::exact(
                vec![
                    LogicalTypeHandle::from(LogicalTypeId::Blob),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                ],
                LogicalTypeHandle::from(LogicalTypeId::Varchar),
            ),
        ]
    }
}

// --- Scoutfish Query Engine (pure Rust, mirroring aixrs/src/scoutfish.rs) ---

#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
enum Strings {
    Single(String),
    Multiple(Vec<String>),
}

impl Strings {
    fn process<F, T>(&self, func: F) -> Result<Vec<T>, String>
    where
        F: Fn(&str) -> Result<T, String>,
    {
        match self {
            Strings::Single(s) => Ok(vec![func(s)?]),
            Strings::Multiple(v) => v.iter().map(|s| func(s)).collect(),
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RawRule {
    #[serde(rename = "sub-fen")]
    sub_fen: Option<Strings>,
    material: Option<Strings>,
    imbalance: Option<Strings>,
    #[serde(rename = "white-move")]
    white_move: Option<Strings>,
    #[serde(rename = "black-move")]
    black_move: Option<Strings>,
    moved: Option<String>,
    captured: Option<String>,
    stm: Option<String>,
    pass: Option<String>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RawStreak {
    streak: Vec<RawRule>,
}

#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
enum RawSequenceElement {
    Rule(RawRule),
    Streak(RawStreak),
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RawSequence {
    sequence: Vec<RawSequenceElement>,
}

#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
enum RawQuery {
    Rule(RawRule),
    Sequence(RawSequence),
    Streak(RawStreak),
}

#[derive(Clone, Copy)]
struct ColoredPieceCounts {
    w_p: u8,
    w_n: u8,
    w_b: u8,
    w_r: u8,
    w_q: u8,
    b_k: u8,
    b_p: u8,
    b_n: u8,
    b_b: u8,
    b_r: u8,
    b_q: u8,
}

impl ColoredPieceCounts {
    fn imbalance(s: &str) -> Result<Self, String> {
        let mut counts = Self {
            w_p: 0,
            w_n: 0,
            w_b: 0,
            w_r: 0,
            w_q: 0,
            b_k: 0,
            b_p: 0,
            b_n: 0,
            b_b: 0,
            b_r: 0,
            b_q: 0,
        };
        let parts: Vec<_> = s.split('v').collect();
        if parts.len() != 2 {
            return Err(format!("invalid imbalance format: {s}"));
        }
        for c in parts[0].chars() {
            match c {
                'P' => counts.w_p += 1,
                'N' => counts.w_n += 1,
                'B' => counts.w_b += 1,
                'R' => counts.w_r += 1,
                'Q' => counts.w_q += 1,
                _ => return Err(format!("invalid piece in imbalance: {c}")),
            }
        }
        for c in parts[1].chars() {
            match c {
                'P' => counts.b_p += 1,
                'N' => counts.b_n += 1,
                'B' => counts.b_b += 1,
                'R' => counts.b_r += 1,
                'Q' => counts.b_q += 1,
                _ => return Err(format!("invalid piece in imbalance: {c}")),
            }
        }
        Ok(counts)
    }

    fn material(s: &str) -> Result<Self, String> {
        if !s.starts_with('K') {
            return Err(format!("invalid material format: {s}"));
        }
        let mut counts = Self {
            w_p: 0,
            w_n: 0,
            w_b: 0,
            w_r: 0,
            w_q: 0,
            b_k: 0,
            b_p: 0,
            b_n: 0,
            b_b: 0,
            b_r: 0,
            b_q: 0,
        };
        let mut white = true;
        for c in s[1..].chars() {
            if white {
                match c {
                    'P' => counts.w_p += 1,
                    'N' => counts.w_n += 1,
                    'B' => counts.w_b += 1,
                    'R' => counts.w_r += 1,
                    'Q' => counts.w_q += 1,
                    'K' => {
                        white = false;
                        counts.b_k = 1;
                    }
                    _ => return Err(format!("invalid piece in material: {c}")),
                }
            } else {
                match c {
                    'P' => counts.b_p += 1,
                    'N' => counts.b_n += 1,
                    'B' => counts.b_b += 1,
                    'R' => counts.b_r += 1,
                    'Q' => counts.b_q += 1,
                    _ => return Err(format!("invalid material format: {s}")),
                }
            }
        }
        if counts.b_k == 0 {
            return Err(format!("invalid material format: {s}"));
        }
        Ok(counts)
    }
}

#[derive(Clone, Copy)]
struct PieceFlags {
    k: bool,
    p: bool,
    n: bool,
    b: bool,
    r: bool,
    q: bool,
}

impl PieceFlags {
    fn parse(s: &str) -> Result<Self, String> {
        let mut flags = Self {
            k: false,
            p: false,
            n: false,
            b: false,
            r: false,
            q: false,
        };
        for c in s.chars() {
            match c {
                'K' => flags.k = true,
                'P' => flags.p = true,
                'N' => flags.n = true,
                'B' => flags.b = true,
                'R' => flags.r = true,
                'Q' => flags.q = true,
                _ => return Err(format!("invalid piece flag: {c}")),
            }
        }
        Ok(flags)
    }

    fn contains(&self, role: Role) -> bool {
        match role {
            Role::King => self.k,
            Role::Pawn => self.p,
            Role::Knight => self.n,
            Role::Bishop => self.b,
            Role::Rook => self.r,
            Role::Queen => self.q,
        }
    }
}

#[derive(Clone, Copy)]
enum SanSubset {
    Normal {
        role: Role,
        file: Option<shakmaty::File>,
        rank: Option<shakmaty::Rank>,
        capture: bool,
        to: Square,
        promotion: Option<Role>,
    },
    Castle(CastlingSide),
}

impl SanSubset {
    fn parse(s: &str) -> Result<Self, String> {
        let san = San::from_str(s).map_err(|_| format!("invalid SAN: {s}"))?;
        match san {
            San::Normal {
                role,
                file,
                rank,
                capture,
                to,
                promotion,
            } => Ok(Self::Normal {
                role,
                file,
                rank,
                capture,
                to,
                promotion,
            }),
            San::Castle(side) => Ok(Self::Castle(side)),
            _ => Err(format!("unsupported SAN: {s}")),
        }
    }

    fn to_san(self) -> San {
        match self {
            Self::Normal {
                role,
                file,
                rank,
                capture,
                to,
                promotion,
            } => San::Normal {
                role,
                file,
                rank,
                capture,
                to,
                promotion,
            },
            Self::Castle(side) => San::Castle(side),
        }
    }
}

#[derive(Clone)]
struct Rule {
    sub_fen: Option<Vec<Subfen>>,
    material: Option<Vec<ColoredPieceCounts>>,
    imbalance: Option<Vec<ColoredPieceCounts>>,
    white_move: Option<Vec<SanSubset>>,
    black_move: Option<Vec<SanSubset>>,
    moved: Option<PieceFlags>,
    captured: Option<PieceFlags>,
    stm: Option<bool>,
    #[allow(dead_code)]
    pass: bool,
}

impl Rule {
    fn from_raw(raw: &RawRule) -> Result<Self, String> {
        Ok(Self {
            sub_fen: raw
                .sub_fen
                .as_ref()
                .map(|s| s.process(Subfen::parse))
                .transpose()?,
            material: raw
                .material
                .as_ref()
                .map(|m| m.process(ColoredPieceCounts::material))
                .transpose()?,
            imbalance: raw
                .imbalance
                .as_ref()
                .map(|i| i.process(ColoredPieceCounts::imbalance))
                .transpose()?,
            white_move: raw
                .white_move
                .as_ref()
                .map(|m| m.process(SanSubset::parse))
                .transpose()?,
            black_move: raw
                .black_move
                .as_ref()
                .map(|m| m.process(SanSubset::parse))
                .transpose()?,
            moved: raw.moved.as_deref().map(PieceFlags::parse).transpose()?,
            captured: raw.captured.as_deref().map(PieceFlags::parse).transpose()?,
            stm: match raw.stm.as_deref() {
                Some("white") => Some(true),
                Some("black") => Some(false),
                Some(other) => return Err(format!("invalid stm: {other}")),
                None => None,
            },
            pass: raw.pass.is_some(),
        })
    }

    fn apply(&self, mv_opt: Option<Move>, pos: &Chess) -> bool {
        if let Some(stm) = self.stm {
            if stm != (pos.turn() == Color::White) {
                return false;
            }
        }
        if pos.turn() == Color::White && self.black_move.is_some() {
            return false;
        }
        if pos.turn() == Color::Black && self.white_move.is_some() {
            return false;
        }

        let board = pos.board();

        if let Some(moved) = &self.moved {
            let Some(mv) = mv_opt else {
                return false;
            };
            let Some(from) = mv.from() else {
                return false;
            };
            if !board.role_at(from).is_some_and(|role| moved.contains(role)) {
                return false;
            }
        }

        if let Some(captured) = &self.captured {
            let Some(mv) = mv_opt else {
                return false;
            };
            if !mv.capture().is_some_and(|role| captured.contains(role)) {
                return false;
            }
        }

        if let Some(material) = &self.material {
            let white = board.white();
            let black = board.black();
            let matched = material.iter().any(|mat| {
                usize::from(mat.w_q) == (board.queens() & white).count()
                    && usize::from(mat.w_r) == (board.rooks() & white).count()
                    && usize::from(mat.w_b) == (board.bishops() & white).count()
                    && usize::from(mat.w_n) == (board.knights() & white).count()
                    && usize::from(mat.w_p) == (board.pawns() & white).count()
                    && usize::from(mat.b_q) == (board.queens() & black).count()
                    && usize::from(mat.b_r) == (board.rooks() & black).count()
                    && usize::from(mat.b_b) == (board.bishops() & black).count()
                    && usize::from(mat.b_n) == (board.knights() & black).count()
                    && usize::from(mat.b_p) == (board.pawns() & black).count()
            });
            if !matched {
                return false;
            }
        }

        if let Some(imbalance) = &self.imbalance {
            let white = board.white();
            let black = board.black();
            let aq = (board.queens() & white).count() as isize
                - (board.queens() & black).count() as isize;
            let ar = (board.rooks() & white).count() as isize
                - (board.rooks() & black).count() as isize;
            let ab = (board.bishops() & white).count() as isize
                - (board.bishops() & black).count() as isize;
            let an = (board.knights() & white).count() as isize
                - (board.knights() & black).count() as isize;
            let ap = (board.pawns() & white).count() as isize
                - (board.pawns() & black).count() as isize;
            let matched = imbalance.iter().any(|imb| {
                (imb.w_q as isize - imb.b_q as isize) == aq
                    && (imb.w_r as isize - imb.b_r as isize) == ar
                    && (imb.w_b as isize - imb.b_b as isize) == ab
                    && (imb.w_n as isize - imb.b_n as isize) == an
                    && (imb.w_p as isize - imb.b_p as isize) == ap
            });
            if !matched {
                return false;
            }
        }

        let candidate_moves = self.white_move.as_ref().or(self.black_move.as_ref());
        if let Some(moves) = candidate_moves {
            let Some(mv) = mv_opt else {
                return false;
            };
            if !moves.iter().any(|candidate| candidate.to_san().matches(mv)) {
                return false;
            }
        }

        if let Some(sub_fen) = &self.sub_fen {
            if !sub_fen.iter().any(|sf| sf.matches_board(board)) {
                return false;
            }
        }

        true
    }
}

#[derive(Clone)]
struct Streak(Vec<Rule>);

struct StreakState {
    check_index: Vec<bool>,
}

impl Streak {
    fn from_raw(raw: &RawStreak) -> Result<Self, String> {
        raw.streak
            .iter()
            .map(Rule::from_raw)
            .collect::<Result<Vec<_>, _>>()
            .map(Self)
    }

    fn new_empty_state(&self) -> StreakState {
        let mut check_index = vec![false; self.0.len()];
        if !check_index.is_empty() {
            check_index[0] = true;
        }
        StreakState { check_index }
    }

    fn apply(&self, mv_opt: Option<Move>, pos: &Chess, state: &mut StreakState) -> bool {
        let len = self.0.len();
        if len == 0 {
            return true;
        }
        for i in (0..len).rev() {
            if state.check_index[i] {
                if self.0[i].apply(mv_opt, pos) {
                    if i == len - 1 {
                        return true;
                    }
                    state.check_index[i + 1] = true;
                } else if i != 0 {
                    state.check_index[i] = false;
                }
            }
        }
        false
    }
}

#[derive(Clone)]
enum SequenceElement {
    Rule(Rule),
    Streak(Streak),
}

#[derive(Clone)]
struct Sequence(Vec<SequenceElement>);

struct SequenceState {
    index: usize,
    inner_streak_state: Option<StreakState>,
}

impl Sequence {
    fn from_raw(raw: &RawSequence) -> Result<Self, String> {
        let mut elements = Vec::with_capacity(raw.sequence.len());
        for e in &raw.sequence {
            match e {
                RawSequenceElement::Rule(r) => elements.push(SequenceElement::Rule(Rule::from_raw(r)?)),
                RawSequenceElement::Streak(s) => elements.push(SequenceElement::Streak(Streak::from_raw(s)?)),
            }
        }
        Ok(Self(elements))
    }

    fn apply(&self, mv_opt: Option<Move>, pos: &Chess, state: &mut SequenceState) -> bool {
        if state.index >= self.0.len() {
            return true;
        }
        match &self.0[state.index] {
            SequenceElement::Rule(r) => {
                if r.apply(mv_opt, pos) {
                    state.index += 1;
                    if state.index == self.0.len() {
                        return true;
                    }
                }
                false
            }
            SequenceElement::Streak(s) => {
                if state.inner_streak_state.is_none() {
                    state.inner_streak_state = Some(s.new_empty_state());
                }
                if s.apply(
                    mv_opt,
                    pos,
                    state
                        .inner_streak_state
                        .as_mut()
                        .expect("streak state initialized"),
                ) {
                    state.index += 1;
                    state.inner_streak_state = None;
                    if state.index == self.0.len() {
                        return true;
                    }
                }
                false
            }
        }
    }
}

#[derive(Clone)]
enum ScoutQuery {
    Rule(Rule),
    Sequence(Sequence),
    Streak(Streak),
}

impl std::fmt::Debug for ScoutQuery {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Rule(_) => f.write_str("ScoutQuery::Rule(..)"),
            Self::Sequence(_) => f.write_str("ScoutQuery::Sequence(..)"),
            Self::Streak(_) => f.write_str("ScoutQuery::Streak(..)"),
        }
    }
}

impl ScoutQuery {
    fn parse(s: &str) -> Result<Self, String> {
        let raw: RawQuery =
            serde_json::from_str(s).map_err(|e| format!("invalid scoutfish query JSON: {e}"))?;
        match raw {
            RawQuery::Rule(r) => Ok(Self::Rule(Rule::from_raw(&r)?)),
            RawQuery::Sequence(seq) => Ok(Self::Sequence(Sequence::from_raw(&seq)?)),
            RawQuery::Streak(st) => Ok(Self::Streak(Streak::from_raw(&st)?)),
        }
    }

    fn matches(&self, game: &[u8], initial_fen: Option<&str>) -> Result<bool, String> {
        let encoded = EncodedGame::from_bytes(game).map_err(|e| e.to_string())?;
        let norm_initial = normalize_initial_fen(initial_fen);
        let decoder = Decoder::new_with_initial_fen(&encoded, norm_initial)
            .map_err(|_| "failed to initialize game decoder".to_string())?;
        let mut pos_opt = Some(initial_position_for_matching(&encoded, norm_initial)?);

        let mut sequence_state = matches!(self, Self::Sequence(_)).then_some(SequenceState {
            index: 0,
            inner_streak_state: None,
        });
        let mut streak_state = match self {
            Self::Streak(s) => Some(s.new_empty_state()),
            _ => None,
        };

        for res in decoder
            .into_iter_moves_and_positions()
            .map(|r| r.map(|(m, p)| (Some(m), Some(p))))
            .chain(std::iter::once(Ok((None, None))))
        {
            let (mv, next_pos) = res.map_err(|_| "failed to decode game move".to_string())?;
            let pos = pos_opt
                .as_ref()
                .ok_or_else(|| "internal scoutfish position state error".to_string())?;

            match self {
                Self::Rule(r) => {
                    if r.apply(mv, pos) {
                        return Ok(true);
                    }
                }
                Self::Sequence(seq) => {
                    if seq.apply(
                        mv,
                        pos,
                        sequence_state
                            .as_mut()
                            .expect("sequence state initialized"),
                    ) {
                        return Ok(true);
                    }
                }
                Self::Streak(st) => {
                    if st.apply(
                        mv,
                        pos,
                        streak_state.as_mut().expect("streak state initialized"),
                    ) {
                        return Ok(true);
                    }
                }
            }
            pos_opt = next_pos;
        }

        Ok(false)
    }
}

type ScoutCache = Arc<Mutex<HashMap<String, ScoutQuery>>>;

fn get_cached_scout_query(cache: &ScoutCache, query: &str) -> Result<ScoutQuery, String> {
    {
        let guard = cache.lock().map_err(|_| "scoutfish cache poisoned".to_string())?;
        if let Some(parsed) = guard.get(query) {
            return Ok(parsed.clone());
        }
    }
    let parsed = ScoutQuery::parse(query)?;
    let mut guard = cache.lock().map_err(|_| "scoutfish cache poisoned".to_string())?;
    guard.insert(query.to_string(), parsed.clone());
    Ok(parsed)
}

#[derive(Default)]
struct ScoutfishQueryScalar;

impl VScalar for ScoutfishQueryScalar {
    type State = ScoutCache;

    fn invoke(
        state: &Self::State,
        input: &mut DataChunkHandle,
        output: &mut dyn WritableVector,
    ) -> Result<(), Box<dyn std::error::Error>> {
        let len = input.len();
        let has_initial_fen = input.num_columns() == 3;
        let games_vec = input.flat_vector(0);
        let query_vec = input.flat_vector(1);
        let initial_vec = has_initial_fen.then(|| input.flat_vector(2));

        let games = unsafe { games_vec.as_slice_with_len::<duckdb_string_t>(len) };
        let queries = unsafe { query_vec.as_slice_with_len::<duckdb_string_t>(len) };
        let initials = initial_vec
            .as_ref()
            .map(|v| unsafe { v.as_slice_with_len::<duckdb_string_t>(len) });

        let mut out_vec = output.flat_vector();
        let mut null_rows = Vec::new();
        {
            let out_slice = unsafe { out_vec.as_mut_slice_with_len::<bool>(len) };

            for row in 0..len {
                let row_u64 = row as u64;
                if games_vec.row_is_null(row_u64) || query_vec.row_is_null(row_u64) {
                    null_rows.push(row);
                    continue;
                }

                let mut game_ptr = games[row];
                let mut query_ptr = queries[row];
                let game_bytes = DuckString::new(&mut game_ptr).as_bytes();
                let query_str = DuckString::new(&mut query_ptr).as_str();
                let parsed_query = get_cached_scout_query(state, query_str.as_ref())?;

                let mut initial_ptr;
                let initial_cow = match (&initial_vec, &initials) {
                    (Some(iv), Some(islice)) if !iv.row_is_null(row_u64) => {
                        initial_ptr = islice[row];
                        Some(DuckString::new(&mut initial_ptr).as_str())
                    }
                    _ => None,
                };

                out_slice[row] = parsed_query.matches(game_bytes, initial_cow.as_deref())?;
            }
        }
        for row in null_rows {
            out_vec.set_null(row);
        }

        Ok(())
    }

    fn signatures() -> Vec<ScalarFunctionSignature> {
        vec![
            ScalarFunctionSignature::exact(
                vec![
                    LogicalTypeHandle::from(LogicalTypeId::Blob),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                ],
                LogicalTypeHandle::from(LogicalTypeId::Boolean),
            ),
            ScalarFunctionSignature::exact(
                vec![
                    LogicalTypeHandle::from(LogicalTypeId::Blob),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                    LogicalTypeHandle::from(LogicalTypeId::Varchar),
                ],
                LogicalTypeHandle::from(LogicalTypeId::Boolean),
            ),
        ]
    }
}

#[allow(dead_code)]
pub fn register_aix_udfs_on_manager(manager: &DuckdbConnectionManager) -> duckdb::Result<()> {
    manager.register_scalar_function::<MatchesFenScalar>("matches_fen")?;
    manager.register_scalar_function::<NextMoveAtFenScalar>("next_move_at_fen")?;
    manager.register_scalar_function::<ScoutfishQueryScalar>("scoutfish_query")?;
    Ok(())
}

#[allow(dead_code)]
pub fn register_aix_udfs(conn: &Connection) -> duckdb::Result<()> {
    conn.register_scalar_function::<MatchesFenScalar>("matches_fen")?;
    conn.register_scalar_function::<NextMoveAtFenScalar>("next_move_at_fen")?;
    conn.register_scalar_function::<ScoutfishQueryScalar>("scoutfish_query")?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use aix_chess_compression::{Encode, Encoder};
    use r2d2::Pool;
    use shakmaty::{san::SanPlus, Chess, Position};

    fn encode_sans(sans: &[&str], level: CompressionLevel, initial_fen: Option<&str>) -> Vec<u8> {
        let mut pos = match initial_fen {
            Some(f) => parse_chess_from_fen(f).unwrap(),
            None => Chess::new(),
        };
        let mut encoder = Encoder::new_with_initial_fen(level, initial_fen).unwrap();
        for s in sans {
            let san = SanPlus::from_ascii(s.as_bytes()).unwrap();
            let mv = san.san.to_move(&pos).unwrap();
            encoder.encode_move(mv).unwrap();
            pos.play_unchecked(mv);
        }
        encoder.finish().into_bytes()
    }

    #[test]
    fn golden_tier2_matches_fen_and_next_move_and_scoutfish() {
        let manager = DuckdbConnectionManager::memory().unwrap();
        register_aix_udfs_on_manager(&manager).unwrap();
        let pool = Pool::new(manager).unwrap();
        let conn = pool.get().unwrap();

        conn.execute_batch(
            "CREATE TABLE games (id INT, fen VARCHAR, movedata BLOB);",
        )
        .unwrap();

        // Game 1: Italian (1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5)
        let g1 = encode_sans(
            &["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5"],
            CompressionLevel::Low,
            None,
        );
        // Game 2: Sicilian (1. e4 c5 2. Nf3 d6)
        let g2 = encode_sans(&["e4", "c5", "Nf3", "d6"], CompressionLevel::High, None);
        // Game 3: Custom FEN (K+P endgame: 4k3/8/8/8/8/8/4P3/4K3 w - - 0 1, 1. e4)
        let custom_fen = "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1";
        let g3 = encode_sans(&["e4"], CompressionLevel::Low, Some(custom_fen));

        conn.execute(
            "INSERT INTO games VALUES (1, NULL, ?), (2, NULL, ?), (3, ?, ?)",
            duckdb::params![g1, g2, custom_fen, g3],
        )
        .unwrap();

        // 1. matches_fen (after 1. e4 e5)
        let after_e4_e5 = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
        let matched_ids: Vec<i32> = conn
            .prepare("SELECT id FROM games WHERE matches_fen(movedata, ?, COALESCE(fen, ?)) ORDER BY id")
            .unwrap()
            .query_map(duckdb::params![after_e4_e5, INITIAL_FEN], |row| row.get(0))
            .unwrap()
            .map(|r| r.unwrap())
            .collect();
        assert_eq!(matched_ids, vec![1]);

        // 2. next_move_at_fen (from start -> e2e4 for all standard games; after 1. e4 -> e7e5 and c7c5; at game end -> '*')
        let after_e4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
        let mut next_moves: Vec<(i32, Option<String>)> = conn
            .prepare("SELECT id, next_move_at_fen(movedata, ?, COALESCE(fen, ?)) FROM games ORDER BY id")
            .unwrap()
            .query_map(duckdb::params![after_e4, INITIAL_FEN], |row| {
                Ok((row.get(0)?, row.get(1)?))
            })
            .unwrap()
            .map(|r| r.unwrap())
            .collect();
        assert_eq!(
            next_moves,
            vec![
                (1, Some("e7e5".to_string())),
                (2, Some("c7c5".to_string())),
                (3, None)
            ]
        );

        let end_g2 = "rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3";
        next_moves = conn
            .prepare("SELECT id, next_move_at_fen(movedata, ?, COALESCE(fen, ?)) FROM games WHERE id = 2")
            .unwrap()
            .query_map(duckdb::params![end_g2, INITIAL_FEN], |row| {
                Ok((row.get(0)?, row.get(1)?))
            })
            .unwrap()
            .map(|r| r.unwrap())
            .collect();
        assert_eq!(next_moves, vec![(2, Some("*".to_string()))]);

        // Custom initial FEN match + end '*'
        let end_g3 = "4k3/8/8/8/4P3/8/8/4K3 b - - 0 1";
        let custom_next: Option<String> = conn
            .prepare("SELECT next_move_at_fen(movedata, ?, COALESCE(fen, ?)) FROM games WHERE id = 3")
            .unwrap()
            .query_row(duckdb::params![end_g3, INITIAL_FEN], |row| row.get(0))
            .unwrap();
        assert_eq!(custom_next, Some("*".to_string()));

        // 3. scoutfish_query (Bc4 moved to c4 -> only Game 1)
        let scout_ids: Vec<i32> = conn
            .prepare(r#"SELECT id FROM games WHERE scoutfish_query(movedata, '{"white-move":"Bc4"}', COALESCE(fen, ?)) ORDER BY id"#)
            .unwrap()
            .query_map(duckdb::params![INITIAL_FEN], |row| row.get(0))
            .unwrap()
            .map(|r| r.unwrap())
            .collect();
        assert_eq!(scout_ids, vec![1]);
    }
}
