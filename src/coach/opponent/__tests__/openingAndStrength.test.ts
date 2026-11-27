import { describe, it, expect } from "vitest";
import { Chess } from "chessops";
import { parseUci } from "chessops";
import { parseSan } from "chessops/san";
import { cpToWinProb, scoreToWinProb } from "../../analyst/winProb";
import { isMaiaEngine, MAIA_DEFAULT_GO_MODE } from "@/utils/engines";
import { gothamchessPersona } from "../../personas/packs/gothamchess";
import { aurelioPersona } from "../../personas/packs/aurelio";
import { resolvePreferredOpponentEngine } from "../selectEngine";
import { getBookMove, getBookMoveDetailed } from "../opening";
import {
  calculateThinkingDelay,
  getEngineSearchParams,
  getMaxLossTolerance,
  getSoftmaxTemperature,
} from "../strength";

describe("Opening Repertoire, Strength Scaling, and WinProb Model", () => {
  it("looks up weighted GothamChess opening lines for both White and Black", () => {
    // White starts with weighted e4/d4/c4 lines
    const firstWhite = getBookMoveDetailed([], gothamchessPersona.openings, "white", () => 0.1);
    expect(firstWhite?.uci).toBeTruthy();
    expect(firstWhite?.openingName).toBeTruthy();

    // After 1. e4 e5, GothamChess as White plays 2. Nc3 (Vienna Game) or 2. Nf3 (Scotch)
    const afterE4E5 = getBookMoveDetailed(
      ["e2e4", "e7e5"],
      gothamchessPersona.openings,
      "white",
      () => 0.05
    );
    expect(afterE4E5).not.toBeNull();
    expect(["g1f3", "b1c3"]).toContain(afterE4E5?.uci);

    // After 1. e4, GothamChess as Black plays Caro-Kann (1... c6)
    const replyToE4 = getBookMoveDetailed(
      ["e2e4"],
      gothamchessPersona.openings,
      "black",
      () => 0.2
    );
    expect(replyToE4?.uci).toBe("c7c6");
    expect(replyToE4?.openingName).toContain("Caro-Kann");

    // Verify returned book move is strictly legal in chessops
    const pos = Chess.default();
    pos.play(parseUci("e2e4")!);
    const mv = parseUci(replyToE4!.uci)!;
    expect(pos.isLegal(mv)).toBe(true);

    // Out-of-book rare sideline returns null so UCI engine takes over
    const rareReply = getBookMove(
      ["a2a4", "h7h5"],
      gothamchessPersona.openings,
      "white"
    );
    expect(rareReply).toBeNull();
  });

  it("also validates all GothamChess built-in opening SAN strings are strictly legal", () => {
    const checkSanLine = (sans: string[]) => {
      const pos = Chess.default();
      for (const san of sans) {
        const parsed = parseSan(pos, san);
        expect(parsed, `Illegal SAN "${san}" in line [${sans.join(" ")}]`).toBeDefined();
        pos.play(parsed!);
      }
    };

    for (const line of gothamchessPersona.openings?.asWhiteLines ?? []) {
      checkSanLine(line.moves);
    }
    for (const [whiteFirstMove, lines] of Object.entries(
      gothamchessPersona.openings?.asBlackLines ?? {}
    )) {
      for (const line of lines) {
        const fullMoves =
          line.moves[0] === whiteFirstMove
            ? line.moves
            : [whiteFirstMove, ...line.moves];
        checkSanLine(fullMoves);
      }
    }
  });

  it("scales engine search params, tolerance, and softmax temperature monotonically with Elo", () => {
    const low = getEngineSearchParams(700);
    const mid = getEngineSearchParams(1500);
    const high = getEngineSearchParams(2200);

    expect(low.depth).toBeLessThan(mid.depth);
    expect(mid.depth).toBeLessThan(high.depth);

    expect(getMaxLossTolerance(600)).toBeGreaterThan(getMaxLossTolerance(1400));
    expect(getMaxLossTolerance(1400)).toBeGreaterThan(getMaxLossTolerance(2200));

    expect(getSoftmaxTemperature(0.7, 800)).toBeGreaterThan(
      getSoftmaxTemperature(0.7, 2200)
    );

    const fastDelay = calculateThinkingDelay(1.0, () => 0.5);
    const slowDelay = calculateThinkingDelay(0.1, () => 0.5);
    expect(fastDelay).toBeGreaterThanOrEqual(350);
    expect(slowDelay).toBeGreaterThan(fastDelay);
  });

  it("computes symmetric Lichess win probabilities from cp and mate scores", () => {
    expect(cpToWinProb(0)).toBe(50);
    const plus300 = cpToWinProb(300);
    const minus300 = cpToWinProb(-300);
    expect(plus300).toBeGreaterThan(70);
    expect(plus300 + minus300).toBeCloseTo(100, 6);

    expect(scoreToWinProb({ mate: 1 })).toBeGreaterThanOrEqual(99.5);
    expect(scoreToWinProb({ mate: -1 })).toBeLessThanOrEqual(0.5);
  });

  it("identifies Maia engines by name or WeightsFile setting and exposes Nodes=1 default goMode", () => {
    expect(MAIA_DEFAULT_GO_MODE).toEqual({ t: "Nodes", c: 1 });
    expect(isMaiaEngine({ name: "Maia 1500", settings: [] })).toBe(true);
    expect(
      isMaiaEngine({
        name: "Lc0 CPU",
        settings: [{ name: "WeightsFile", value: "C:\\engines\\maia-1100.pb.gz" }],
      })
    ).toBe(true);
    expect(isMaiaEngine({ name: "Stockfish 19", settings: [] })).toBe(false);
    expect(isMaiaEngine(null)).toBe(false);
  });

  it("auto-selects the closest installed Maia weight for GothamChess by Elo and falls back cleanly", () => {
    const engines = [
      { id: "sf", name: "Stockfish", elo: 3600 },
      { id: "m11", name: "Maia 1100", elo: 1100 },
      { id: "m15", name: "Maia 1500", elo: 1500 },
      { id: "m19", name: "Maia 1900", elo: 1900 },
    ];

    expect(gothamchessPersona.preferredEngine).toBe("maia");
    expect(resolvePreferredOpponentEngine(engines, gothamchessPersona, 900)?.id).toBe("m11");
    expect(resolvePreferredOpponentEngine(engines, gothamchessPersona, 1400)?.id).toBe("m15");
    expect(resolvePreferredOpponentEngine(engines, gothamchessPersona, 2000)?.id).toBe("m19");

    // Non-Maia coach keeps Stockfish by default
    expect(resolvePreferredOpponentEngine(engines, aurelioPersona, 1400)?.id).toBe("sf");

    // Explicit engine selection overrides persona preference
    expect(resolvePreferredOpponentEngine(engines, gothamchessPersona, 1400, "sf")?.id).toBe("sf");

    // Clean fallback to Stockfish if Maia is not installed
    expect(resolvePreferredOpponentEngine([{ id: "sf", name: "Stockfish", elo: 3600 }], gothamchessPersona, 1400)?.id).toBe("sf");
  });
});
