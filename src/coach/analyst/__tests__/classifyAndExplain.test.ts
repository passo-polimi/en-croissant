import { describe, it, expect } from "vitest";
import {
  classifyMove,
  calculateGameAccuracy,
  detectMaterialSacrifice,
  scoreToMoverWinProb,
} from "../classifyMove";
import { explain, uciPvToSan } from "../explain";
import { generateHint } from "../hints";

describe("Phase 3 Gate: 15+ Known FEN Positions for classifyMove & explain", () => {
  // 1. Book Move 1: e4
  it("Position 1: Book move (1. e4)", () => {
    const classification = classifyMove({
      winProbBefore: 52.0,
      winProbAfter: 52.0,
      isBook: true,
    });
    expect(classification.classification).toBe("book");
    expect(classification.loss).toBe(0);

    const explanation = explain({
      fenBefore: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
      fenAfter: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
      playedUci: "e2e4",
      classification: classification.classification,
      winProbBefore: 52.0,
      winProbAfter: 52.0,
    });
    expect(explanation.type).toBe("controlled-center");
    expect(explanation.message.it).toContain("centro");
  });

  // 2. Book Move 2: 1... e5
  it("Position 2: Book move (1... e5)", () => {
    const classification = classifyMove({
      winProbBefore: 48.0,
      winProbAfter: 48.0,
      isBook: true,
    });
    expect(classification.classification).toBe("book");

    const explanation = explain({
      fenBefore: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
      fenAfter: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2",
      playedUci: "e7e5",
      classification: "book",
      winProbBefore: 48.0,
      winProbAfter: 48.0,
    });
    expect(explanation.type).toBe("controlled-center");
  });

  // 3. Good Development: 2. Nf3
  it("Position 3: Good minor piece development (2. Nf3)", () => {
    const classification = classifyMove({
      winProbBefore: 52.5,
      winProbAfter: 52.0,
    });
    expect(classification.classification).toBe("best");

    const explanation = explain({
      fenBefore: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2",
      fenAfter: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
      playedUci: "g1f3",
      classification: classification.classification,
      winProbBefore: 52.5,
      winProbAfter: 52.0,
    });
    expect(explanation.type).toBe("good-development");
    expect(explanation.involvedSquares).toEqual(["f3"]);
  });

  // 4. Center push: 2... d5
  it("Position 4: Center pawn contest (2... d5)", () => {
    const classification = classifyMove({
      winProbBefore: 48.0,
      winProbAfter: 46.5,
    });
    expect(classification.classification).toBe("best");

    const explanation = explain({
      fenBefore: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
      fenAfter: "rnbqkbnr/ppp2ppp/8/3pp3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3",
      playedUci: "d7d5",
      classification: classification.classification,
      winProbBefore: 48.0,
      winProbAfter: 46.5,
    });
    expect(explanation.type).toBe("controlled-center");
    expect(explanation.involvedSquares).toEqual(["d5"]);
  });

  // 5. King weakening move: 2. f3?
  it("Position 5: Weakening king's safety (2. f3?)", () => {
    const classification = classifyMove({
      winProbBefore: 52.0,
      winProbAfter: 40.0,
    });
    expect(classification.classification).toBe("inaccuracy");

    const explanation = explain({
      fenBefore: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2",
      fenAfter: "rnbqkbnr/pppp1ppp/8/4p3/4P3/5P2/PPPP2PP/RNBQKBNR b KQkq - 0 2",
      playedUci: "f2f3",
      classification: classification.classification,
      winProbBefore: 52.0,
      winProbAfter: 40.0,
    });
    expect(explanation.type).toBe("weakens-king");
    expect(explanation.involvedSquares).toEqual(["f3"]);
  });

  // 6. Fool's Mate blunder allowing immediate mate: 2. g4??
  it("Position 6: Allows forced checkmate (Fool's Mate 2. g4??)", () => {
    const classification = classifyMove({
      winProbBefore: 45.0,
      winProbAfter: 0.1,
    });
    expect(classification.classification).toBe("blunder");

    const explanation = explain({
      fenBefore: "rnbqkbnr/pppp1ppp/8/4p3/5P2/8/PPPPP1PP/RNBQKBNR w KQkq e6 0 2",
      fenAfter: "rnbqkbnr/pppp1ppp/8/4p3/5PP1/8/PPPPP2P/RNBQKBNR b KQkq g3 0 2",
      playedUci: "g2g4",
      classification: classification.classification,
      winProbBefore: 45.0,
      winProbAfter: 0.1,
      evalAfter: { mate: -1 },
    });
    expect(explanation.type).toBe("allows-mate");
    expect(explanation.message.it).toContain("scacco matto");
  });

  // 7. Hanging Queen Blunder: 1. e4 e5 2. Qh5 Nc6 3. Qxe5+??
  it("Position 7: Hanging queen (3. Qxe5+??)", () => {
    const classification = classifyMove({
      winProbBefore: 50.0,
      winProbAfter: 5.0,
    });
    expect(classification.classification).toBe("blunder");

    // After 3. Qxe5+, Black knight on c6 can simply capture the queen on e5
    const explanation = explain({
      fenBefore: "r1bqkbnr/pppp1ppp/2n5/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR w KQkq - 2 3",
      fenAfter: "r1bqkbnr/pppp1ppp/2n5/4Q3/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 0 3",
      playedUci: "h5e5",
      classification: classification.classification,
      winProbBefore: 50.0,
      winProbAfter: 5.0,
    });
    expect(explanation.type).toBe("hangs-piece");
    expect(explanation.pieceRole).toBe("queen");
    expect(explanation.involvedSquares).toEqual(["e5"]);
  });

  // 8. Decisive checkmate: Scholar's mate 4. Qxf7#
  it("Position 8: Decisive checkmate (Scholar's mate 4. Qxf7#)", () => {
    const classification = classifyMove({
      winProbBefore: 99.0,
      winProbAfter: 100.0,
    });
    expect(classification.classification).toBe("best");

    const explanation = explain({
      fenBefore: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      fenAfter: "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 0 4",
      playedUci: "h5f7",
      classification: classification.classification,
      winProbBefore: 99.0,
      winProbAfter: 100.0,
    });
    expect(explanation.type).toBe("delivers-mate");
    expect(explanation.involvedSquares).toEqual(["f7"]);
  });

  // 9. Missed winning tactic: 1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 White misses mate in 1
  it("Position 9: Missed tactic in winning position", () => {
    const classification = classifyMove({
      winProbBefore: 85.0,
      winProbAfter: 55.0,
    });
    expect(classification.classification).toBe("mistake");

    const explanation = explain({
      fenBefore: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      fenAfter: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/2N5/PPPP1PPP/R1B1K1NR b KQkq - 5 4",
      playedUci: "b1c3",
      bestUci: "h5f7",
      classification: classification.classification,
      winProbBefore: 85.0,
      winProbAfter: 55.0,
    });
    expect(explanation.type).toBe("missed-tactic");
    expect(explanation.message.it).toContain("h5f7");
  });

  // 10. Brilliant Sacrifice: Greek Gift or piece sacrifice
  it("Position 10: Brilliant sound sacrifice", () => {
    const classification = classifyMove({
      winProbBefore: 60.0,
      winProbAfter: 65.0,
      isSacrifice: true,
    });
    expect(classification.classification).toBe("brilliant");

    const explanation = explain({
      fenBefore: "rnbq1rk1/ppp2ppp/4pn2/3p4/2PP4/2N1PN2/PP3PPP/R1BQKB1R w KQ - 0 6",
      fenAfter: "rnbq1rk1/ppp2ppB/4pn2/3p4/2PP4/2N1PN2/PP3PPP/R1BQK2R b KQ - 0 6",
      playedUci: "f1h7",
      classification: classification.classification,
      winProbBefore: 60.0,
      winProbAfter: 65.0,
    });
    expect(explanation.type).toBe("generic");
    expect(explanation.message.it).toContain("brillante");
  });

  // 11. Forced Move: Only 1 legal move when in double check
  it("Position 11: Forced move", () => {
    const classification = classifyMove({
      winProbBefore: 20.0,
      winProbAfter: 20.0,
      isForced: true,
    });
    expect(classification.classification).toBe("forced");
    expect(classification.accuracy).toBe(100.0);
  });

  // 12. Excellent move: 0-0 castling
  it("Position 12: Excellent solid move (O-O)", () => {
    const classification = classifyMove({
      winProbBefore: 55.0,
      winProbAfter: 51.5,
    });
    expect(classification.classification).toBe("excellent");
  });

  // 13. Good move (loss 7%)
  it("Position 13: Good move (loss 7%)", () => {
    const classification = classifyMove({
      winProbBefore: 50.0,
      winProbAfter: 43.0,
    });
    expect(classification.classification).toBe("good");
    expect(classification.loss).toBe(7.0);
  });

  // 14. Mistake (loss 25%)
  it("Position 14: Mistake (loss 25%)", () => {
    const classification = classifyMove({
      winProbBefore: 60.0,
      winProbAfter: 35.0,
    });
    expect(classification.classification).toBe("mistake");
    expect(classification.loss).toBe(25.0);
  });

  // 15. Game accuracy calculation
  it("Position 15: Game accuracy calculation", () => {
    const accuracies = [100, 95, 90, 80, 50, 20];
    const avg = calculateGameAccuracy(accuracies);
    expect(avg).toBe(72.5);
  });

  // 16. Progressive Hints Generation (Levels 1, 2, 3)
  it("Position 16: Hints tier 1, 2, 3 generation", () => {
    // White to move, best move is Nf3 (g1f3)
    const fen = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2";
    const h1 = generateHint({ fen, bestUci: "g1f3", level: 1 });
    expect(h1.level).toBe(1);
    expect(h1.shapes.length).toBe(0);
    expect(h1.text.it).toContain("knight");

    const h2 = generateHint({ fen, bestUci: "g1f3", level: 2 });
    expect(h2.level).toBe(2);
    expect(h2.shapes.length).toBe(1);
    expect(h2.shapes[0].orig).toBe("g1");
    expect(h2.shapes[0].dest).toBeUndefined(); // Target circle!

    const h3 = generateHint({ fen, bestUci: "g1f3", level: 3 });
    expect(h3.level).toBe(3);
    expect(h3.shapes.length).toBe(1);
    expect(h3.shapes[0].orig).toBe("g1");
    expect(h3.shapes[0].dest).toBe("f3"); // Full arrow!
  });

  // 17. Great move (only winning move with >=10% gap vs 2nd best)
  it("Position 17: Great move detection when only one move keeps advantage", () => {
    const res = classifyMove({
      winProbBefore: 68.0,
      winProbAfter: 67.5,
      bestWinProb: 68.0,
      secondBestWinProb: 48.0,
      playedUci: "d1h5",
      bestUci: "d1h5",
    });
    expect(res.classification).toBe("great");
  });

  // 18. Miss (missing a tactical punishment on opponent blunder)
  it("Position 18: Miss detection when failing to punish winning tactic", () => {
    const res = classifyMove({
      winProbBefore: 78.0,
      winProbAfter: 52.0,
      bestWinProb: 78.0,
      playedUci: "a2a3",
      bestUci: "d1h5",
    });
    expect(res.classification).toBe("miss");
  });

  // 19. Material sacrifice detector (Greek Gift Bxh7+)
  it("Position 19: Detects real material sacrifice on Bxh7+", () => {
    const greekGiftFen =
      "rnbq1rk1/ppp2ppp/4pn2/3p4/2PP4/2NB1N2/PP3PPP/R1BQ1RK1 w - - 0 7";
    expect(detectMaterialSacrifice(greekGiftFen, "d3h7")).toBe(true);
    // Quiet move is not a sacrifice
    expect(detectMaterialSacrifice(greekGiftFen, "a2a3")).toBe(false);
  });

  // 20. White-POV score conversion for Black mover
  it("Position 20: Converts White-POV score correctly for Black to move", () => {
    // Score is -300 cp (Black is up 3 pawns in White POV)
    const blackWinProb = scoreToMoverWinProb({ cp: -300 }, "black", "white");
    expect(blackWinProb).toBeGreaterThan(70);
    const whiteWinProb = scoreToMoverWinProb({ cp: -300 }, "white", "white");
    expect(whiteWinProb).toBeLessThan(30);
  });

  // 21. uciPvToSan converts multi-move UCI PV to SAN
  it("Position 21: Converts UCI PV sequence to SAN", () => {
    const startFen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    const sanList = uciPvToSan(startFen, ["e2e4", "e7e5", "g1f3"]);
    expect(sanList).toEqual(["e4", "e5", "Nf3"]);
  });

  // 22. Fork detection on Knight fork (Nc7+ hitting king and rook)
  it("Position 22: Detects fork on double attack", () => {
    const fenBefore = "r3k2r/ppp2ppp/2n5/1N1p4/8/8/PPP2PPP/R3K2R w KQkq - 0 1";
    const fenAfter = "r3k2r/ppN2ppp/2n5/3p4/8/8/PPP2PPP/R3K2R b KQkq - 0 1";
    const explanation = explain({
      fenBefore,
      fenAfter,
      playedUci: "b5c7",
      classification: "great",
      winProbBefore: 60,
      winProbAfter: 85,
    });
    expect(explanation.type).toBe("fork");
    expect(explanation.involvedSquares).toEqual(["c7"]);
  });

  // 23. Miss explanation attaches bestArrow and refutationArrow when PV provided
  it("Position 23: Miss explanation includes bestArrow and refutationArrow", () => {
    const explanation = explain({
      fenBefore: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      fenAfter: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/2N5/PPPP1PPP/R1B1K1NR b KQkq - 5 4",
      playedUci: "b1c3",
      bestUci: "h5f7",
      refutationPvUci: ["d8e7", "d2d3"],
      classification: "miss",
      winProbBefore: 88,
      winProbAfter: 55,
    });
    expect(explanation.type).toBe("missed-tactic");
    expect(explanation.bestArrow).toEqual({ orig: "h5", dest: "f7" });
    expect(explanation.refutationArrow).toEqual({ orig: "d8", dest: "e7" });
    expect(explanation.refutationPvSan).toEqual(["Qe7", "d3"]);
  });
});
