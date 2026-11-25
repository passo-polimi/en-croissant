import { describe, it, expect } from "vitest";
import { selectMove, type CandidateMove } from "../selectMove";
import {
  getEngineSearchParams,
  getMaxLossTolerance,
  getSoftmaxTemperature,
  calculateThinkingDelay,
} from "../strength";
import { getBookMove } from "../opening";
import type { StyleProfile } from "../../personas/types";

describe("strength configuration", () => {
  it("scales engine search params according to Elo", () => {
    const low = getEngineSearchParams(600);
    const mid = getEngineSearchParams(1300);
    const high = getEngineSearchParams(2200);

    expect(low.depth).toBeLessThan(mid.depth);
    expect(mid.depth).toBeLessThan(high.depth);
  });

  it("calculates loss tolerance strictly by Elo", () => {
    const lowTol = getMaxLossTolerance(600);
    const highTol = getMaxLossTolerance(2200);

    expect(lowTol).toBeGreaterThan(highTol);
    expect(highTol).toBeLessThanOrEqual(1.5);
  });

  it("calculates realistic thinking delays", () => {
    const fastDelay = calculateThinkingDelay(1.0, () => 0.5);
    const slowDelay = calculateThinkingDelay(0.1, () => 0.5);

    expect(fastDelay).toBeLessThan(slowDelay);
    expect(fastDelay).toBeGreaterThanOrEqual(350);
  });
});

describe("opening book lookup", () => {
  it("matches Italian Game for Aurelio as White", () => {
    const openings = {
      asWhite: ["e4", "e5", "Nf3", "Nc6", "Bc4"],
    };

    // Ply 0 (start)
    expect(getBookMove([], openings, "white")).toBe("e2e4");

    // Ply 2 (after 1. e4 e5)
    expect(getBookMove(["e2e4", "e7e5"], openings, "white")).toBe("g1f3");

    // Deviated line
    expect(getBookMove(["e2e4", "c7c5"], openings, "white")).toBeNull();
  });

  it("matches Black response against 1. e4", () => {
    const openings = {
      asWhite: ["e4"],
      asBlack: {
        e4: ["e4", "c5"], // Sicilian
      },
    };

    expect(getBookMove(["e2e4"], openings, "black")).toBe("c7c5");
  });
});

describe("selectMove logic and style bias", () => {
  const neutralStyle: StyleProfile = {
    aggression: 0.5,
    solidity: 0.5,
    trickiness: 0.8,
    simplification: 0.5,
    riskTaking: 0.5,
    consistency: 0.9,
    tempo: 0.7,
  };

  const aggressiveStyle: StyleProfile = {
    aggression: 0.95,
    solidity: 0.2,
    trickiness: 0.8,
    simplification: 0.3,
    riskTaking: 0.8,
    consistency: 0.8,
    tempo: 0.9,
  };

  const solidStyle: StyleProfile = {
    aggression: 0.2,
    solidity: 0.95,
    trickiness: 0.8,
    simplification: 0.6,
    riskTaking: 0.2,
    consistency: 0.9,
    tempo: 0.5,
  };

  // Position: White to move.
  // 1. e4 e5 2. Nf3 Nc6 3. Bc4
  // Let's use a position where White has multiple moves:
  // e.g. "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3"
  // Candidate moves:
  // - Bc4 (quiet/developing: f1c4)
  // - Nxe5? (tactical capture: f3e5)
  // - Bb5 (developing: f1b5)
  // - d4 (pawn push)
  const fen = "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3";

  it("at high Elo selects the best engine move with high probability", () => {
    const candidates: CandidateMove[] = [
      { uci: "f1c4", cp: 35 }, // Best move (+0.35)
      { uci: "f1b5", cp: 30 },
      { uci: "d2d4", cp: 20 },
      { uci: "b1c3", cp: 15 },
    ];

    // High elo (2200), high consistency -> temperature is very low
    const result = selectMove({
      fen,
      candidates,
      style: neutralStyle,
      elo: 2200,
      rng: () => 0.01, // Selects top
    });

    expect(result.selectedMove.uci).toBe("f1c4");
    const topEval = result.evaluations.find((e) => e.uci === "f1c4");
    expect(topEval?.probability).toBeGreaterThan(0.7);
  });

  it("filters out moves that exceed the max loss tolerance", () => {
    const candidates: CandidateMove[] = [
      { uci: "f1c4", cp: 30 }, // Best
      { uci: "f1b5", cp: 28 }, // Close
      { uci: "h2h3", cp: -150 }, // Blunder, loss ~30%
    ];

    const result = selectMove({
      fen,
      candidates,
      style: aggressiveStyle,
      elo: 1600, // Tolerance ~8%
    });

    // The blunder "h2h3" should not even be in evaluations pool
    const blunderEval = result.evaluations.find((e) => e.uci === "h2h3");
    expect(blunderEval).toBeUndefined();
  });

  it("favors aggressive captures/checks for high-aggression style (Lampo)", () => {
    // In this position, let's suppose White has two moves with identical engine eval:
    // Move A: f3e5 (capture Nxe5)
    // Move B: f1c4 (quiet Bc4)
    const candidates: CandidateMove[] = [
      { uci: "f1c4", cp: 25 },
      { uci: "f3e5", cp: 25 },
    ];

    const resultLampo = selectMove({
      fen,
      candidates,
      style: aggressiveStyle,
      elo: 1500,
    });

    const captureEval = resultLampo.evaluations.find((e) => e.uci === "f3e5");
    const quietEval = resultLampo.evaluations.find((e) => e.uci === "f1c4");

    expect(captureEval).toBeDefined();
    expect(quietEval).toBeDefined();
    expect(captureEval!.styleBonus).toBeGreaterThan(quietEval!.styleBonus);
    expect(captureEval!.probability).toBeGreaterThan(quietEval!.probability);
  });

  it("favors solid quiet moves for high-solidity style (Aurelio)", () => {
    const candidates: CandidateMove[] = [
      { uci: "f1c4", cp: 25 },
      { uci: "f3e5", cp: 25 }, // Capture
    ];

    const resultAurelio = selectMove({
      fen,
      candidates,
      style: solidStyle,
      elo: 1500,
    });

    const captureEval = resultAurelio.evaluations.find((e) => e.uci === "f3e5");
    const quietEval = resultAurelio.evaluations.find((e) => e.uci === "f1c4");

    expect(quietEval!.styleBonus).toBeGreaterThan(captureEval!.styleBonus);
    expect(quietEval!.probability).toBeGreaterThan(captureEval!.probability);
  });

  it("safely handles a single candidate move", () => {
    const candidates: CandidateMove[] = [{ uci: "f1c4", cp: 20 }];
    const result = selectMove({
      fen,
      candidates,
      style: neutralStyle,
      elo: 1200,
    });

    expect(result.selectedMove.uci).toBe("f1c4");
    expect(result.evaluations.length).toBe(1);
    expect(result.evaluations[0].probability).toBe(1.0);
  });

  it("correctly inverts White-POV engine scores when Black is to move", () => {
    // Position: 1. e4 (Black to move)
    const blackToMoveFen =
      "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";

    // From White POV (as emitted by En Croissant Rust backend):
    // - "c7c5" has cp: +20 (good/equal for Black)
    // - "f7f5" has cp: +350 (bad for Black, +3.5 pawns for White!)
    const candidates: CandidateMove[] = [
      { uci: "c7c5", cp: 20 },
      { uci: "f7f5", cp: 350 },
    ];

    const result = selectMove({
      fen: blackToMoveFen,
      candidates,
      style: neutralStyle,
      elo: 2000,
      scorePerspective: "white",
      rng: () => 0.05,
    });

    expect(result.selectedMove.uci).toBe("c7c5");
    const c5Eval = result.evaluations.find((e) => e.uci === "c7c5");
    expect(c5Eval).toBeDefined();
    expect(c5Eval!.winProb).toBeLessThan(50); // White is +0.2 -> Black winProb < 50
    // Blunder f7f5 (White +3.5) must be strictly excluded from Black's pool at Elo 2000!
    expect(result.evaluations.find((e) => e.uci === "f7f5")).toBeUndefined();
  });
});
