import { describe, it, expect } from "vitest";
import { parseUci } from "chessops";
import { createTreeStore } from "@/state/store/tree";
import {
  buildMoveReviewKey,
  computeTakebackTargetPath,
  deriveCoachStatsFromMainline,
  type MoveReviewEntry,
} from "../coachReview";

describe("coachReview tree-derived stats and rollback helpers", () => {
  it("computes takeback targets cleanly for user turn, bot turn, and history browsing", () => {
    const store = createTreeStore();
    store.getState().makeMove({ payload: parseUci("e2e4")! }); // ply 1 (user)
    store.getState().makeMove({ payload: parseUci("e7e5")! }); // ply 2 (bot)
    store.getState().makeMove({ payload: parseUci("g1f3")! }); // ply 3 (user)
    store.getState().makeMove({ payload: parseUci("b8c6")! }); // ply 4 (bot)

    const root = store.getState().root;
    // User's turn at ply 4 -> rewinds 2 plies to [0, 0]
    expect(computeTakebackTargetPath(root, [0, 0, 0, 0], true)).toEqual([0, 0]);
    // Bot's turn at ply 4 -> rewinds 1 ply to [0, 0, 0]
    expect(computeTakebackTargetPath(root, [0, 0, 0, 0], false)).toEqual([0, 0, 0]);
    // Viewing history at ply 1 -> truncates right to [0]
    expect(computeTakebackTargetPath(root, [0], true)).toEqual([0]);
  });

  it("recalculates user and coach accuracies deterministically after rollback", () => {
    const store = createTreeStore();
    store.getState().makeMove({ payload: parseUci("e2e4")! }); // halfMoves 1 (white)
    store.getState().makeMove({ payload: parseUci("e7e5")! }); // halfMoves 2 (black)
    store.getState().makeMove({ payload: parseUci("d1h5")! }); // halfMoves 3 (white blunder)
    store.getState().makeMove({ payload: parseUci("g7g6")! }); // halfMoves 4 (black blunder)

    const reviewMap = new Map<string, MoveReviewEntry>();
    reviewMap.set(buildMoveReviewKey(1, "e2e4"), {
      moveKey: "1:e2e4",
      halfMoves: 1,
      color: "white",
      uci: "e2e4",
      san: "e4",
      classification: "best",
      winProbBefore: 52,
      winProbAfter: 52,
      loss: 0,
      accuracy: 100,
    });
    reviewMap.set(buildMoveReviewKey(2, "e7e5"), {
      moveKey: "2:e7e5",
      halfMoves: 2,
      color: "black",
      uci: "e7e5",
      san: "e5",
      classification: "excellent",
      winProbBefore: 48,
      winProbAfter: 44,
      loss: 4,
      accuracy: 84,
    });
    reviewMap.set(buildMoveReviewKey(3, "d1h5"), {
      moveKey: "3:d1h5",
      halfMoves: 3,
      color: "white",
      uci: "d1h5",
      san: "Qh5",
      classification: "blunder",
      winProbBefore: 52,
      winProbAfter: 12,
      loss: 40,
      accuracy: 15,
      explanation: {
        type: "hangs-piece",
        message: { it: "Svista!", en: "Blunder!" },
      },
    });
    reviewMap.set(buildMoveReviewKey(4, "g7g6"), {
      moveKey: "4:g7g6",
      halfMoves: 4,
      color: "black",
      uci: "g7g6",
      san: "g6",
      classification: "mistake",
      winProbBefore: 88,
      winProbAfter: 60,
      loss: 28,
      accuracy: 30,
    });

    const beforeRollback = deriveCoachStatsFromMainline(store.getState().root, reviewMap, "white");
    expect(beforeRollback.userAccuracy).toBe(57.5); // avg(100, 15)
    expect(beforeRollback.coachAccuracy).toBe(57); // avg(84, 30)
    expect(beforeRollback.classificationsCount.blunder).toBe(1);
    expect(beforeRollback.keyMoments).toHaveLength(1);

    // User rolls back to after 1... e5 (path [0, 0]) and stats automatically exclude plies 3 and 4
    store.getState().truncateAfterPath([0, 0]);
    const afterRollback = deriveCoachStatsFromMainline(store.getState().root, reviewMap, "white");
    expect(afterRollback.userAccuracy).toBe(100);
    expect(afterRollback.coachAccuracy).toBe(84);
    expect(afterRollback.classificationsCount.blunder).toBe(0);
    expect(afterRollback.keyMoments).toHaveLength(0);
  });
});
