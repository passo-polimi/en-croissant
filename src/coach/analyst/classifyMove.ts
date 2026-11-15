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
  | "forced";

export interface ClassificationResult {
  classification: MoveClassification;
  winProbBefore: number;
  winProbAfter: number;
  loss: number;
  accuracy: number;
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
}

/**
 * Canonical move classification based on win probability delta:
 * loss = winProb(before) - winProb(after).
 */
export function classifyMove(options: ClassifyMoveOptions): ClassificationResult {
  const { winProbBefore, winProbAfter, isBook, isForced, isSacrifice } = options;

  // Book move check
  if (isBook) {
    return {
      classification: "book",
      winProbBefore,
      winProbAfter,
      loss: 0,
      accuracy: 100.0,
    };
  }

  // Forced move check (only 1 legal move)
  if (isForced) {
    return {
      classification: "forced",
      winProbBefore,
      winProbAfter,
      loss: 0,
      accuracy: 100.0,
    };
  }

  // Loss in win probability
  const rawLoss = winProbBefore - winProbAfter;
  // If engine depth noise gives a negative loss (eval improved), clamp loss to 0
  const loss = +Math.max(0, rawLoss).toFixed(2);
  const accuracy = calculateMoveAccuracy(loss);

  let classification: MoveClassification;

  // Brilliant move: genuine sound sacrifice that retains winning/equal evaluation
  if (isSacrifice && loss <= 2.0 && winProbAfter >= 50.0) {
    classification = "brilliant";
  } else if (loss <= 2.0) {
    classification = "best";
  } else if (loss <= 5.0) {
    classification = "excellent";
  } else if (loss <= 10.0) {
    classification = "good";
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
