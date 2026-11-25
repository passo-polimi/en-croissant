import type { Key } from "@lichess-org/chessground/types";
import { makeUci } from "chessops";
import type { TreeNode } from "@/utils/treeReducer";
import { calculateGameAccuracy, type MoveClassification } from "../analyst/classifyMove";
import type { ExplanationResult } from "../analyst/explain";
import type { KeyMoment } from "../ui/CoachSummary";

export interface MoveReviewEntry {
  moveKey: string;
  halfMoves: number;
  color: "white" | "black";
  uci: string;
  san: string;
  classification: MoveClassification;
  winProbBefore: number;
  winProbAfter: number;
  loss: number;
  accuracy: number;
  bestUci?: string;
  bestSan?: string;
  refutationPvSan?: string[];
  refutationArrow?: { orig: Key; dest: Key };
  bestArrow?: { orig: Key; dest: Key };
  explanation?: ExplanationResult;
}

export function buildMoveReviewKey(halfMoves: number, uci: string): string {
  return `${halfMoves}:${uci}`;
}

export interface MainlineInfo {
  endPath: number[];
  endNode: TreeNode;
  uciMoves: string[];
  nodes: Array<{ path: number[]; node: TreeNode; color: "white" | "black" }>;
}

/**
 * Extracts mainline path, UCI history, and ordered move nodes from the TreeStore root.
 */
export function getMainlineInfo(root: TreeNode): MainlineInfo {
  const endPath: number[] = [];
  const uciMoves: string[] = [];
  const nodes: Array<{ path: number[]; node: TreeNode; color: "white" | "black" }> = [];

  let curr = root;
  while (curr.children.length > 0) {
    const next = curr.children[0];
    endPath.push(0);
    if (next.move) {
      uciMoves.push(makeUci(next.move));
    }
    const color: "white" | "black" = next.halfMoves % 2 === 1 ? "white" : "black";
    nodes.push({ path: [...endPath], node: next, color });
    curr = next;
  }

  return {
    endPath,
    endNode: curr,
    uciMoves,
    nodes,
  };
}

/**
 * Computes the rollback path to rewind the user's latest turn cleanly:
 * - If at mainline end and it's currently user's turn (with >=2 plies), rewind 2 plies (bot + user).
 * - If bot hasn't moved yet or game ended on user's move (>=1 ply), rewind 1 ply.
 * - If user is currently inspecting an earlier move in history (`currentPosition`), truncate right there!
 */
export function computeTakebackTargetPath(
  root: TreeNode,
  currentPosition: number[],
  isUserTurn: boolean
): number[] {
  const mainline = getMainlineInfo(root);

  // If browsing history at an earlier ply, rollback straight to the viewed position
  if (currentPosition.length < mainline.endPath.length) {
    return [...currentPosition];
  }

  const totalPlies = mainline.nodes.length;
  if (totalPlies === 0) return [];

  if (isUserTurn && totalPlies >= 2) {
    return mainline.endPath.slice(0, totalPlies - 2);
  }
  return mainline.endPath.slice(0, totalPlies - 1);
}

export interface DerivedCoachStats {
  userAccuracy: number;
  coachAccuracy: number;
  classificationsCount: Record<MoveClassification, number>;
  keyMoments: KeyMoment[];
}

const EMPTY_COUNTS: Record<MoveClassification, number> = {
  brilliant: 0,
  great: 0,
  best: 0,
  excellent: 0,
  good: 0,
  book: 0,
  inaccuracy: 0,
  mistake: 0,
  blunder: 0,
  miss: 0,
  forced: 0,
};

/**
 * Derives user accuracy, coach accuracy, badge breakdowns, and critical key moments
 * directly from the current mainline in `TreeStore`, guaranteeing zero drift after takebacks/rollbacks.
 */
export function deriveCoachStatsFromMainline(
  root: TreeNode,
  reviewMap: ReadonlyMap<string, MoveReviewEntry>,
  userColor: "white" | "black"
): DerivedCoachStats {
  const mainline = getMainlineInfo(root);
  const userAccuracies: number[] = [];
  const coachAccuracies: number[] = [];
  const counts: Record<MoveClassification, number> = { ...EMPTY_COUNTS };
  const candidateMoments: Array<{ moment: KeyMoment; priority: number }> = [];

  for (const item of mainline.nodes) {
    if (!item.node.move) continue;
    const uci = makeUci(item.node.move);
    const key = buildMoveReviewKey(item.node.halfMoves, uci);
    const entry = reviewMap.get(key);
    if (!entry) continue;

    if (item.color === userColor) {
      userAccuracies.push(entry.accuracy);
      counts[entry.classification] = (counts[entry.classification] ?? 0) + 1;

      if (
        entry.explanation &&
        (entry.classification === "blunder" ||
          entry.classification === "miss" ||
          entry.classification === "mistake" ||
          entry.classification === "brilliant" ||
          entry.classification === "great")
      ) {
        const priority =
          entry.classification === "blunder"
            ? 100 + entry.loss
            : entry.classification === "miss"
              ? 85 + entry.loss
              : entry.classification === "mistake"
                ? 70 + entry.loss
                : 60;

        candidateMoments.push({
          priority,
          moment: {
            moveNumber: Math.ceil(item.node.halfMoves / 2),
            san: item.node.san ?? uci,
            color: item.color,
            classification: entry.classification,
            explanation: entry.explanation,
          },
        });
      }
    } else {
      coachAccuracies.push(entry.accuracy);
    }
  }

  candidateMoments.sort((a, b) => b.priority - a.priority);

  return {
    userAccuracy: calculateGameAccuracy(userAccuracies),
    coachAccuracy: calculateGameAccuracy(coachAccuracies),
    classificationsCount: counts,
    keyMoments: candidateMoments.slice(0, 3).map((m) => m.moment),
  };
}
