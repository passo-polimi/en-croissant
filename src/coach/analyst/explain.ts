import type { Key } from "@lichess-org/chessground/types";
import { Chess, makeSquare, parseUci } from "chessops";
import { parseFen } from "chessops/fen";
import { makeSan } from "chessops/san";
import type { MoveClassification } from "./classifyMove";

export type ExplanationType =
  | "delivers-mate"
  | "allows-mate"
  | "hangs-piece"
  | "allows-capture"
  | "missed-tactic"
  | "fork"
  | "weakens-king"
  | "gives-check"
  | "good-development"
  | "controlled-center"
  | "generic";

export interface ExplanationResult {
  type: ExplanationType;
  message: {
    it: string;
    en: string;
  };
  involvedSquares?: string[];
  pieceRole?: string;
  bestSan?: string;
  refutationPvSan?: string[];
  refutationArrow?: { orig: Key; dest: Key };
  bestArrow?: { orig: Key; dest: Key };
}

export interface MoveContext {
  fenBefore: string;
  fenAfter: string;
  playedUci: string;
  bestUci?: string;
  /** Opponent top reply PV UCI moves from fenAfter */
  refutationPvUci?: string[];
  classification: MoveClassification;
  winProbBefore: number;
  winProbAfter: number;
  evalAfter?: { cp?: number; mate?: number };
}

const PIECE_VALUES: Record<string, number> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 100,
};

/**
 * Converts a sequence of UCI moves from `fenStart` into human-readable SAN strings.
 */
export function uciPvToSan(fenStart: string, pvUci: string[], maxPlies = 3): string[] {
  const result: string[] = [];
  try {
    const setup = parseFen(fenStart).unwrap();
    const pos = Chess.fromSetup(setup).unwrap();
    for (const uci of pvUci.slice(0, maxPlies)) {
      const m = parseUci(uci);
      if (!m || !pos.isLegal(m)) break;
      result.push(makeSan(pos, m));
      pos.play(m);
    }
  } catch {
    // Ignore parse failures
  }
  return result;
}

function uciToArrow(uci?: string): { orig: Key; dest: Key } | undefined {
  if (!uci || uci.length < 4) return undefined;
  const m = parseUci(uci);
  if (!m || !("from" in m) || !("to" in m)) return undefined;
  return {
    orig: makeSquare(m.from) as Key,
    dest: makeSquare(m.to) as Key,
  };
}

/**
 * Generates structured, localized move explanations based on position features,
 * chessops board analysis, and engine PV lines.
 */
export function explain(context: MoveContext): ExplanationResult {
  const {
    fenBefore,
    fenAfter,
    playedUci,
    bestUci,
    refutationPvUci,
    classification,
    winProbBefore,
    evalAfter,
  } = context;

  const move = parseUci(playedUci);
  const setupBefore = parseFen(fenBefore).unwrap();
  const posBefore = Chess.fromSetup(setupBefore).unwrap();
  const setupAfter = parseFen(fenAfter).unwrap();
  const posAfter = Chess.fromSetup(setupAfter).unwrap();

  const fromSquare = move && "from" in move ? makeSquare(move.from) : undefined;
  const toSquare = move && "to" in move ? makeSquare(move.to) : undefined;
  const movingPiece = move && "from" in move ? posBefore.board.get(move.from) : undefined;

  // Convert bestUci and refutation PV into SAN for readable explanations
  let bestSan: string | undefined;
  if (bestUci) {
    const bestMove = parseUci(bestUci);
    if (bestMove && posBefore.isLegal(bestMove)) {
      bestSan = makeSan(posBefore, bestMove);
    }
  }
  const refutationPvSan = refutationPvUci ? uciPvToSan(fenAfter, refutationPvUci, 3) : [];
  const bestArrow = uciToArrow(bestUci);
  const refutationArrow = uciToArrow(refutationPvUci?.[0]);

  const bestLabel = bestSan && bestUci ? `${bestSan} (${bestUci})` : (bestUci ?? "");
  const pvSuffixIt =
    refutationPvSan.length > 0 ? ` L'avversario può rispondere con ${refutationPvSan.join(" ")}.` : "";
  const pvSuffixEn =
    refutationPvSan.length > 0 ? ` Opponent can reply with ${refutationPvSan.join(" ")}.` : "";

  // 1. Delivers Mate
  if (posAfter.isCheckmate()) {
    return {
      type: "delivers-mate",
      message: {
        it: "Scacco matto! Partita conclusa con una vittoria impeccabile.",
        en: "Checkmate! Game finishes with an impeccable victory.",
      },
      involvedSquares: toSquare ? [toSquare] : undefined,
      bestSan,
      refutationPvSan,
      bestArrow,
      refutationArrow,
    };
  }

  // 2. Allows Mate
  if (evalAfter?.mate !== undefined && evalAfter.mate < 0) {
    const mateDistance = Math.abs(evalAfter.mate);
    return {
      type: "allows-mate",
      message: {
        it: `Attenzione: questa mossa permette all'avversario uno scacco matto forzato in ${mateDistance}!${pvSuffixIt}`,
        en: `Watch out: this move allows the opponent a forced checkmate in ${mateDistance}!${pvSuffixEn}`,
      },
      involvedSquares: toSquare ? [toSquare] : undefined,
      bestSan,
      refutationPvSan,
      bestArrow,
      refutationArrow,
    };
  }

  // 3. Fork detection on strong tactical moves (checked before generic check)
  if (
    move &&
    "to" in move &&
    movingPiece &&
    (classification === "brilliant" ||
      classification === "great" ||
      classification === "best" ||
      classification === "excellent")
  ) {
    const movedVal = PIECE_VALUES[movingPiece.role] ?? 1;
    const enemyColor = posBefore.turn === "white" ? "black" : "white";
    let valuableTargets = 0;
    const hyp = posAfter.clone();
    hyp.turn = posBefore.turn;
    const pseudoDests = hyp.allDests().get(move.to);
    if (pseudoDests) {
      for (const sq of pseudoDests) {
        const target = posAfter.board.get(sq);
        if (target && target.color === enemyColor) {
          const tVal = PIECE_VALUES[target.role] ?? 1;
          if (
            tVal >= movedVal ||
            target.role === "king" ||
            target.role === "queen" ||
            target.role === "rook"
          ) {
            valuableTargets++;
          }
        }
      }
    }
    if (valuableTargets >= 2) {
      return {
        type: "fork",
        message: {
          it: `Ottimo doppio attacco da ${toSquare}: metti pressione su più pezzi avversari contemporaneamente!`,
          en: `Great double attack from ${toSquare}: pressuring multiple enemy pieces at once!`,
        },
        involvedSquares: toSquare ? [toSquare] : undefined,
        pieceRole: movingPiece.role,
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    }
  }

  // 4. Gives Check on good/best/great moves
  if (posAfter.isCheck()) {
    if (
      classification === "best" ||
      classification === "great" ||
      classification === "excellent" ||
      classification === "good"
    ) {
      return {
        type: "gives-check",
        message: {
          it: `Uno scacco deciso su ${toSquare} che mette pressione immediata sul re avversario.`,
          en: `A decisive check on ${toSquare} putting immediate pressure on the enemy king.`,
        },
        involvedSquares: toSquare ? [toSquare] : undefined,
        pieceRole: movingPiece?.role,
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    }
  }

  // 4. Hangs Piece (blunder or mistake leaving moved piece attacked)
  if (
    (classification === "blunder" || classification === "mistake") &&
    move &&
    "to" in move
  ) {
    const opponentDests = posAfter.allDests();
    let isAttacked = false;
    for (const [_, destSet] of opponentDests) {
      if (destSet.has(move.to)) {
        isAttacked = true;
        break;
      }
    }

    if (isAttacked && movingPiece && movingPiece.role !== "pawn") {
      return {
        type: "hangs-piece",
        message: {
          it: `Questa mossa lascia il pezzo (${movingPiece.role}) indifeso su ${toSquare}.${pvSuffixIt}`,
          en: `This move hangs the piece (${movingPiece.role}) on ${toSquare}.${pvSuffixEn}`,
        },
        involvedSquares: [toSquare!],
        pieceRole: movingPiece.role,
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    }
  }

  // 5. Missed Tactic (Miss ⊗ or blunder/mistake when winning >= 60%)
  if (
    (classification === "miss" ||
      ((classification === "blunder" || classification === "mistake") &&
        winProbBefore >= 60.0)) &&
    bestUci
  ) {
    return {
      type: "missed-tactic",
      message: {
        it: `C'era un'opportunità tattica importante con ${bestLabel}, ma purtroppo è sfuggita.`,
        en: `There was a key tactical opportunity with ${bestLabel}, but it was missed.`,
      },
      involvedSquares: bestUci.length >= 4 ? [bestUci.slice(0, 2), bestUci.slice(2, 4)] : undefined,
      bestSan,
      refutationPvSan,
      bestArrow,
      refutationArrow,
    };
  }

  // 7. Weakens King
  if (
    movingPiece?.role === "pawn" &&
    (fromSquare === "f2" ||
      fromSquare === "f7" ||
      fromSquare === "g2" ||
      fromSquare === "g7") &&
    (classification === "inaccuracy" ||
      classification === "mistake" ||
      classification === "blunder")
  ) {
    return {
      type: "weakens-king",
      message: {
        it: `Avanzare il pedone in ${toSquare} indebolisce le diagonali e la sicurezza del re.${pvSuffixIt}`,
        en: `Advancing the pawn to ${toSquare} weakens the diagonals and your king's safety.${pvSuffixEn}`,
      },
      involvedSquares: [toSquare!],
      pieceRole: "pawn",
      bestSan,
      refutationPvSan,
      bestArrow,
      refutationArrow,
    };
  }

  // 8. Center Control
  if (
    movingPiece?.role === "pawn" &&
    (toSquare === "e4" ||
      toSquare === "d4" ||
      toSquare === "e5" ||
      toSquare === "d5" ||
      toSquare === "c4" ||
      toSquare === "c5") &&
    (classification === "best" ||
      classification === "excellent" ||
      classification === "good" ||
      classification === "book")
  ) {
    return {
      type: "controlled-center",
      message: {
        it: `Una solida spinta al centro con ${toSquare} che contesta lo spazio e apre linee.`,
        en: `A solid central push with ${toSquare} contesting space and opening lines.`,
      },
      involvedSquares: [toSquare!],
      pieceRole: "pawn",
      bestSan,
      refutationPvSan,
      bestArrow,
      refutationArrow,
    };
  }

  // 9. Good Development
  if (
    (movingPiece?.role === "knight" || movingPiece?.role === "bishop") &&
    (classification === "best" ||
      classification === "excellent" ||
      classification === "good" ||
      classification === "book")
  ) {
    return {
      type: "good-development",
      message: {
        it: `Ottimo sviluppo: ${movingPiece.role} entra in gioco attivo su ${toSquare}.`,
        en: `Great development: ${movingPiece.role} enters active play on ${toSquare}.`,
      },
      involvedSquares: [toSquare!],
      pieceRole: movingPiece.role,
      bestSan,
      refutationPvSan,
      bestArrow,
      refutationArrow,
    };
  }

  // 10. Generic fallbacks
  switch (classification) {
    case "brilliant":
      return {
        type: "generic",
        message: {
          it: "Mossa brillante! Un sacrificio impeccabile che ribalta la partita a tuo favore.",
          en: "Brilliant move! A stunning sacrifice giving you a decisive upper hand.",
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    case "great":
      return {
        type: "generic",
        message: {
          it: "Grande mossa! Era l'unica continuazione precisa per mantenere il controllo.",
          en: "Great move! That was the only precise continuation to keep control.",
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    case "best":
      return {
        type: "generic",
        message: {
          it: "La mossa migliore sulla scacchiera: precisa, solida ed efficace.",
          en: "The best move on the board: precise, solid, and effective.",
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    case "excellent":
      return {
        type: "generic",
        message: {
          it: "Mossa eccellente: mantiene pienamente il controllo della posizione.",
          en: "Excellent move: keeps full control of the position.",
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    case "good":
      return {
        type: "generic",
        message: {
          it: "Buona continuazione: una scelta pratica e ragionevole.",
          en: "Good continuation: a practical and sensible choice.",
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    case "inaccuracy":
      return {
        type: "generic",
        message: {
          it: `Una piccola imprecisione${bestSan ? `: era più incisiva ${bestSan}` : ""}.`,
          en: `A slight inaccuracy${bestSan ? `: ${bestSan} was sharper` : ""}.`,
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    case "mistake":
      return {
        type: "generic",
        message: {
          it: `Un errore che compromette la posizione.${bestSan ? ` Meglio era ${bestSan}.` : ""}${pvSuffixIt}`,
          en: `A mistake compromising your position.${bestSan ? ` ${bestSan} was better.` : ""}${pvSuffixEn}`,
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    case "blunder":
      return {
        type: "generic",
        message: {
          it: `Una svista grave che sposta nettamente il vantaggio.${bestSan ? ` Era necessario giocare ${bestSan}.` : ""}${pvSuffixIt}`,
          en: `A serious blunder swinging the advantage.${bestSan ? ` You needed ${bestSan}.` : ""}${pvSuffixEn}`,
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    case "book":
      return {
        type: "generic",
        message: {
          it: "Mossa da libro: linea teorica ben conosciuta e consolidata.",
          en: "Book move: a well-established theoretical line.",
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
    default:
      return {
        type: "generic",
        message: {
          it: "Mossa registrata correttamente.",
          en: "Move recorded cleanly.",
        },
        bestSan,
        refutationPvSan,
        bestArrow,
        refutationArrow,
      };
  }
}
