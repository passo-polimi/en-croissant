import { Chess, makeSquare, parseUci } from "chessops";
import { parseFen } from "chessops/fen";
import type { MoveClassification } from "./classifyMove";

export type ExplanationType =
  | "delivers-mate"
  | "allows-mate"
  | "hangs-piece"
  | "allows-capture"
  | "missed-tactic"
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
}

export interface MoveContext {
  fenBefore: string;
  fenAfter: string;
  playedUci: string;
  bestUci?: string;
  classification: MoveClassification;
  winProbBefore: number;
  winProbAfter: number;
  evalAfter?: { cp?: number; mate?: number };
}

/**
 * Generates structured, localized move explanations based on position features
 * and classification.
 */
export function explain(context: MoveContext): ExplanationResult {
  const {
    fenBefore,
    fenAfter,
    playedUci,
    bestUci,
    classification,
    winProbBefore,
    winProbAfter,
    evalAfter,
  } = context;

  const move = parseUci(playedUci);

  // Parse positions
  const setupBefore = parseFen(fenBefore).unwrap();
  const posBefore = Chess.fromSetup(setupBefore).unwrap();

  const setupAfter = parseFen(fenAfter).unwrap();
  const posAfter = Chess.fromSetup(setupAfter).unwrap();

  const fromSquare = move && "from" in move ? makeSquare(move.from) : undefined;
  const toSquare = move && "to" in move ? makeSquare(move.to) : undefined;
  const movingPiece = move && "from" in move ? posBefore.board.get(move.from) : undefined;
  const targetPiece = move && "to" in move ? posBefore.board.get(move.to) : undefined;

  // 1. Delivers Mate
  if (posAfter.isCheckmate()) {
    return {
      type: "delivers-mate",
      message: {
        it: "Scacco matto! Partita conclusa con una vittoria impeccabile.",
        en: "Checkmate! Game finishes with an impeccable victory.",
      },
      involvedSquares: toSquare ? [toSquare] : undefined,
    };
  }

  // 2. Allows Mate (Mover blunder allowing opponent to force checkmate)
  if (evalAfter?.mate !== undefined && evalAfter.mate < 0) {
    const mateDistance = Math.abs(evalAfter.mate);
    return {
      type: "allows-mate",
      message: {
        it: `Attenzione: questa mossa permette all'avversario uno scacco matto forzato in ${mateDistance}!`,
        en: `Watch out: this move allows the opponent a forced checkmate in ${mateDistance}!`,
      },
      involvedSquares: toSquare ? [toSquare] : undefined,
    };
  }

  // 2. Gives Check
  if (posAfter.isCheck()) {
    if (classification === "best" || classification === "excellent" || classification === "good") {
      return {
        type: "gives-check",
        message: {
          it: `Uno scacco deciso su ${toSquare} che mette pressione immediata sul re avversario.`,
          en: `A decisive check on ${toSquare} putting immediate pressure on the enemy king.`,
        },
        involvedSquares: toSquare ? [toSquare] : undefined,
        pieceRole: movingPiece?.role,
      };
    }
  }

  // 3. Hangs Piece (Blunder or Mistake where played piece is undefended or given away)
  if (
    (classification === "blunder" || classification === "mistake") &&
    move &&
    "to" in move
  ) {
    // Check if the destination square is attacked by opponent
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
          it: `Questa mossa lascia il pezzo (${movingPiece.role}) indifeso su ${toSquare}.`,
          en: `This move hangs the piece (${movingPiece.role}) on ${toSquare}.`,
        },
        involvedSquares: [toSquare!],
        pieceRole: movingPiece.role,
      };
    }
  }

  // 4. Missed Tactic (Player blundered away a winning position)
  if (
    (classification === "blunder" || classification === "mistake") &&
    winProbBefore >= 60.0 &&
    bestUci
  ) {
    return {
      type: "missed-tactic",
      message: {
        it: `C'era un'opportunità tattica importante con ${bestUci}, ma purtroppo è sfuggita.`,
        en: `There was a key tactical opportunity with ${bestUci}, but it was missed.`,
      },
      involvedSquares: bestUci.length >= 4 ? [bestUci.slice(0, 2), bestUci.slice(2, 4)] : undefined,
    };
  }

  // 5. Weakens King (e.g. pushing f2/f7 pawns or damaging king cover)
  if (
    movingPiece?.role === "pawn" &&
    (fromSquare === "f2" || fromSquare === "f7" || fromSquare === "g2" || fromSquare === "g7") &&
    (classification === "inaccuracy" || classification === "mistake" || classification === "blunder")
  ) {
    return {
      type: "weakens-king",
      message: {
        it: `Avanzare il pedone in ${toSquare} indebolisce le diagonali e la sicurezza del re.`,
        en: `Advancing the pawn to ${toSquare} weakens the diagonals and your king's safety.`,
      },
      involvedSquares: [toSquare!],
      pieceRole: "pawn",
    };
  }

  // 6. Center Control (e4, d4, e5, d5, c4, c5)
  if (
    movingPiece?.role === "pawn" &&
    (toSquare === "e4" || toSquare === "d4" || toSquare === "e5" || toSquare === "d5" || toSquare === "c4" || toSquare === "c5") &&
    (classification === "best" || classification === "excellent" || classification === "good" || classification === "book")
  ) {
    return {
      type: "controlled-center",
      message: {
        it: `Una solida spinta al centro con ${toSquare} che contesta lo spazio e apre linee.`,
        en: `A solid central push with ${toSquare} contesting space and opening lines.`,
      },
      involvedSquares: [toSquare!],
      pieceRole: "pawn",
    };
  }

  // 7. Good Development
  if (
    (movingPiece?.role === "knight" || movingPiece?.role === "bishop") &&
    (classification === "best" || classification === "excellent" || classification === "good" || classification === "book")
  ) {
    return {
      type: "good-development",
      message: {
        it: `Ottimo sviluppo: ${movingPiece.role} entra in gioco attivo su ${toSquare}.`,
        en: `Great development: ${movingPiece.role} enters active play on ${toSquare}.`,
      },
      involvedSquares: [toSquare!],
      pieceRole: movingPiece.role,
    };
  }

  // 8. Generic fallbacks
  switch (classification) {
    case "brilliant":
      return {
        type: "generic",
        message: {
          it: "Mossa brillante! Un sacrificio impeccabile che ribalta la partita a tuo favore.",
          en: "Brilliant move! A stunning sacrifice giving you a decisive upper hand.",
        },
      };
    case "best":
      return {
        type: "generic",
        message: {
          it: "La mossa migliore sulla scacchiera: precisa, solida ed efficace.",
          en: "The best move on the board: precise, solid, and effective.",
        },
      };
    case "excellent":
      return {
        type: "generic",
        message: {
          it: "Mossa eccellente: mantiene pienamente il controllo della posizione.",
          en: "Excellent move: keeps full control of the position.",
        },
      };
    case "good":
      return {
        type: "generic",
        message: {
          it: "Buona continuazione: una scelta pratica e ragionevole.",
          en: "Good continuation: a practical and sensible choice.",
        },
      };
    case "inaccuracy":
      return {
        type: "generic",
        message: {
          it: "Una piccola imprecisione che cede un filo di iniziativa all'avversario.",
          en: "A slight inaccuracy giving some initiative to your opponent.",
        },
      };
    case "mistake":
      return {
        type: "generic",
        message: {
          it: "Un errore che compromette la stabilità della tua posizione.",
          en: "A mistake compromising the stability of your position.",
        },
      };
    case "blunder":
      return {
        type: "generic",
        message: {
          it: "Una svista grave che sposta nettamente il vantaggio all'avversario.",
          en: "A serious blunder handing a major advantage to the opponent.",
        },
      };
    case "book":
      return {
        type: "generic",
        message: {
          it: "Mossa da libro: linea teorica ben conosciuta e consolidata.",
          en: "Book move: a well-established theoretical line.",
        },
      };
    default:
      return {
        type: "generic",
        message: {
          it: "Mossa registrata correttamente.",
          en: "Move recorded cleanly.",
        },
      };
  }
}
