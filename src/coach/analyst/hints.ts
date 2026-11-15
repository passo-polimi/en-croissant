import { Chess, makeSquare, parseUci } from "chessops";
import { parseFen } from "chessops/fen";
import type { DrawShape } from "@lichess-org/chessground/draw";
import type { Key } from "@lichess-org/chessground/types";

export interface CoachHint {
  level: 1 | 2 | 3;
  text: {
    it: string;
    en: string;
  };
  shapes: DrawShape[];
}

export interface HintGenerationParams {
  fen: string;
  bestUci: string;
  level: 1 | 2 | 3;
}

/**
 * Generates 3-tier progressive hints:
 * - Level 1: Conceptual theme / piece role
 * - Level 2: Target circle on starting square (Chessground drawable)
 * - Level 3: Full arrow showing the entire best move (Chessground drawable)
 */
export function generateHint(params: HintGenerationParams): CoachHint {
  const { fen, bestUci, level } = params;

  const move = parseUci(bestUci);
  const setup = parseFen(fen).unwrap();
  const pos = Chess.fromSetup(setup).unwrap();

  if (!move || !("from" in move) || !("to" in move)) {
    return {
      level,
      text: {
        it: "Cerca di sviluppare i pezzi e garantire la sicurezza del re.",
        en: "Focus on piece development and king safety.",
      },
      shapes: [],
    };
  }

  const orig = makeSquare(move.from);
  const dest = makeSquare(move.to);
  const piece = pos.board.get(move.from);
  const isCapture = !!pos.board.get(move.to);

  // Clone and test check
  const clone = pos.clone();
  clone.play(move);
  const givesCheck = clone.isCheck();

  if (level === 1) {
    let ideaIt = "Cerca di migliorare il posizionamento dei tuoi pezzi.";
    let ideaEn = "Look to improve your piece positioning.";

    if (givesCheck) {
      ideaIt = "C'è uno scacco forte che può disorganizzare la difesa avversaria.";
      ideaEn = "There is a strong check that can disrupt the enemy defenses.";
    } else if (isCapture) {
      ideaIt = "C'è un'opportunità tattica di cattura favorevole sulla scacchiera.";
      ideaEn = "There is a favorable capture opportunity on the board.";
    } else if (piece?.role === "knight" || piece?.role === "bishop") {
      ideaIt = `Considera di attivare il tuo ${piece.role} verso una casa più centrale o aggressiva.`;
      ideaEn = `Consider activating your ${piece.role} towards a more central or attacking square.`;
    } else if (piece?.role === "rook") {
      ideaIt = "Cerca di prendere il controllo di una colonna aperta o semiaperta con la torre.";
      ideaEn = "Look to claim an open or semi-open file with your rook.";
    } else if (piece?.role === "queen") {
      ideaIt = "La donna può trovare una casa attiva con forte pressione tattica.";
      ideaEn = "The queen can find an active square with strong tactical pressure.";
    } else if (piece?.role === "king") {
      ideaIt = "Garantisci la sicurezza del re con un arrocco o un riposizionamento difensivo.";
      ideaEn = "Ensure your king's safety through castling or defensive repositioning.";
    } else if (piece?.role === "pawn") {
      ideaIt = "Una spinta di pedone può aprire linee o contendere spazio al centro.";
      ideaEn = "A pawn push can open lines or challenge space in the center.";
    }

    return {
      level: 1,
      text: { it: ideaIt, en: ideaEn },
      shapes: [],
    };
  }

  if (level === 2) {
    const roleNameIt = piece?.role ?? "pezzo";
    const roleNameEn = piece?.role ?? "piece";

    return {
      level: 2,
      text: {
        it: `Guarda attentamente la casa ${orig}. Quale mossa con il ${roleNameIt} crea la minaccia migliore?`,
        en: `Look closely at square ${orig}. What move with the ${roleNameEn} creates the best threat?`,
      },
      shapes: [
        {
          orig: orig as Key,
          brush: "paleBlue",
        },
      ],
    };
  }

  // Level 3: Full solution with arrow
  return {
    level: 3,
    text: {
      it: `Gioca ${bestUci.toUpperCase()} (${orig} ➔ ${dest}). Questa è la continuazione migliore per il motore.`,
      en: `Play ${bestUci.toUpperCase()} (${orig} ➔ ${dest}). This is the engine's top continuation.`,
    },
    shapes: [
      {
        orig: orig as Key,
        dest: dest as Key,
        brush: "green",
      },
    ],
  };
}
