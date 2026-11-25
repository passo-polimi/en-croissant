import { Chess, parseUci, type Color } from "chessops";
import { parseFen } from "chessops/fen";
import { scoreToWinProb } from "./winProb";

export type MoveClassification =
  | "book"
  | "brilliant"
  | "great"
  | "best"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "miss"
  | "forced";

export interface ClassificationResult {
  classification: MoveClassification;
  winProbBefore: number;
  winProbAfter: number;
  loss: number;
  accuracy: number;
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
 * Converts an evaluation score (cp/mate) to 0..100 win probability from `moverColor`'s POV.
 * By default `perspective = "white"` matches En Croissant's backend (`parse_uci_attrs`).
 */
export function scoreToMoverWinProb(
  score: { cp?: number; mate?: number } | undefined,
  moverColor: Color,
  perspective: "white" | "mover" = "white"
): number {
  if (!score) return 50.0;
  const invert = perspective === "white" && moverColor === "black";
  const cp = score.cp !== undefined ? (invert ? -score.cp : score.cp) : undefined;
  const mate = score.mate !== undefined ? (invert ? -score.mate : score.mate) : undefined;
  return scoreToWinProb({ cp, mate });
}

/**
 * Heuristic check for whether a move represents a genuine material sacrifice:
 * moving/exposing a higher-value non-king piece to capture by a lower-value enemy piece
 * or onto an enemy-attacked square without immediately winning greater material.
 */
export function detectMaterialSacrifice(fenBefore: string, moveUci: string): boolean {
  try {
    const move = parseUci(moveUci);
    if (!move || !("from" in move) || !("to" in move)) return false;

    const setup = parseFen(fenBefore).unwrap();
    const posBefore = Chess.fromSetup(setup).unwrap();
    const movingPiece = posBefore.board.get(move.from);
    if (!movingPiece || movingPiece.role === "pawn" || movingPiece.role === "king") {
      return false;
    }

    const capturedPiece = posBefore.board.get(move.to);
    const movingVal = PIECE_VALUES[movingPiece.role] ?? 0;
    const capturedVal = capturedPiece ? (PIECE_VALUES[capturedPiece.role] ?? 0) : 0;

    // Capturing a piece of equal or greater value is a trade/gain, not a sacrifice
    if (capturedVal >= movingVal) {
      return false;
    }

    const posAfter = posBefore.clone();
    posAfter.play(move);

    // Check if the destination square can now be captured by the opponent
    const opponentDests = posAfter.allDests();
    let lowestAttackerVal = Infinity;
    for (const [oppFrom, destSet] of opponentDests) {
      if (destSet.has(move.to)) {
        const oppPiece = posAfter.board.get(oppFrom);
        const oppVal = oppPiece ? (PIECE_VALUES[oppPiece.role] ?? 99) : 99;
        if (oppVal < lowestAttackerVal) {
          lowestAttackerVal = oppVal;
        }
      }
    }

    if (lowestAttackerVal === Infinity) {
      return false;
    }

    // Sacrifice if either opponent attacks it with a lesser piece, or we left it down on material vs captured
    return movingVal - capturedVal >= 2 && lowestAttackerVal <= movingVal;
  } catch {
    return false;
  }
}

/**
 * Calculates per-move accuracy percentage (0..100) using the standard exponential decay model.
 */
export function calculateMoveAccuracy(winProbLoss: number): number {
  const loss = Math.max(0, winProbLoss);
  const raw = 103.1668 * Math.exp(-0.04354 * loss) - 3.1668;
  return +Math.max(0, Math.min(100, raw)).toFixed(1);
}

/**
 * Calculates average game accuracy from an array of move accuracies.
 */
export function calculateGameAccuracy(moveAccuracies: number[]): number {
  if (moveAccuracies.length === 0) return 100.0;
  const sum = moveAccuracies.reduce((acc, v) => acc + v, 0);
  return +(sum / moveAccuracies.length).toFixed(1);
}

export interface ClassifyMoveOptions {
  winProbBefore: number;
  winProbAfter: number;
  isBook?: boolean;
  isForced?: boolean;
  isSacrifice?: boolean;
  bestWinProb?: number;
  secondBestWinProb?: number;
  playedUci?: string;
  bestUci?: string;
}

/**
 * Canonical move classification based on win probability delta:
 * loss = winProb(before) - winProb(after), enhanced with Great, Brilliant, and Miss detection.
 */
export function classifyMove(options: ClassifyMoveOptions): ClassificationResult {
  const {
    winProbBefore,
    winProbAfter,
    isBook,
    isForced,
    isSacrifice,
    bestWinProb,
    secondBestWinProb,
    playedUci,
    bestUci,
  } = options;

  if (isBook) {
    return {
      classification: "book",
      winProbBefore,
      winProbAfter,
      loss: 0,
      accuracy: 100.0,
    };
  }

  if (isForced) {
    return {
      classification: "forced",
      winProbBefore,
      winProbAfter,
      loss: 0,
      accuracy: 100.0,
    };
  }

  const rawLoss = winProbBefore - winProbAfter;
  const loss = +Math.max(0, rawLoss).toFixed(2);
  const accuracy = calculateMoveAccuracy(loss);

  const playedTopMove = !!playedUci && !!bestUci && playedUci === bestUci;
  const refBestProb = bestWinProb ?? winProbBefore;
  const isOnlyStrongMove =
    playedTopMove &&
    secondBestWinProb !== undefined &&
    refBestProb - secondBestWinProb >= 10.0 &&
    winProbAfter >= 35.0;

  // Miss: opponent offered a big winning opportunity (>=62% winProb), user played another move
  // dropping substantial advantage (>=15% loss) without necessarily dropping into a lost position.
  const isMissedWin =
    !!playedUci &&
    !!bestUci &&
    playedUci !== bestUci &&
    refBestProb >= 62.0 &&
    loss >= 15.0 &&
    winProbAfter >= 42.0 &&
    loss <= 35.0;

  let classification: MoveClassification;

  if (isSacrifice && loss <= 2.5 && winProbAfter >= 45.0 && winProbBefore < 94.0) {
    classification = "brilliant";
  } else if (isOnlyStrongMove && loss <= 2.5) {
    classification = "great";
  } else if (loss <= 2.0) {
    classification = "best";
  } else if (loss <= 5.0) {
    classification = "excellent";
  } else if (loss <= 10.0) {
    classification = "good";
  } else if (isMissedWin) {
    classification = "miss";
  } else if (loss <= 20.0) {
    classification = "inaccuracy";
  } else if (loss <= 35.0) {
    classification = "mistake";
  } else {
    classification = "blunder";
  }

  return {
    classification,
    winProbBefore,
    winProbAfter,
    loss,
    accuracy,
  };
}
