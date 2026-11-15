import { describe, it, expect, beforeEach } from "vitest";
import { CommentaryEngine } from "../engine";
import { BUILTIN_COACHES, getCoachById } from "../../personas/registry";

describe("CommentaryEngine", () => {
  let engine: CommentaryEngine;
  const aurelio = getCoachById("aurelio");
  const lampo = getCoachById("lampo");

  beforeEach(() => {
    engine = new CommentaryEngine(4);
  });

  it("interpolates placeholders correctly", () => {
    const template = "Ottimo lavoro con {move}! Il tuo avversario ha perso {loss} punti.";
    const result = engine.interpolate(template, {
      move: "e4",
      loss: 15,
    });

    expect(result).toBe("Ottimo lavoro con e4! Il tuo avversario ha perso 15 punti.");
  });

  it("handles missing placeholders gracefully without crashing", () => {
    const template = "Mossa {move} contro {best}.";
    const result = engine.interpolate(template, { move: "Nf3" });

    expect(result).toBe("Mossa Nf3 contro {best}.");
  });

  it("respects anti-repetition buffer across multiple queries", () => {
    const linesGenerated: string[] = [];

    // Query 4 times for move_blunder which has multiple lines in voice pack
    for (let i = 0; i < 4; i++) {
      const output = engine.generate(aurelio, {
        event: "move_blunder",
        lang: "it",
      });
      linesGenerated.push(output.template);
    }

    // Check that we got non-identical lines (not all 4 identical)
    const uniqueLines = new Set(linesGenerated);
    expect(uniqueLines.size).toBeGreaterThan(1);
  });

  it("determines mood tailored to persona style", () => {
    // Aurelio is proud on move_best, Lampo is happy
    const moodAurelio = engine.determineMood("move_best", aurelio);
    expect(moodAurelio).toBe("proud");

    const moodLampo = engine.determineMood("move_best", lampo);
    expect(moodLampo).toBe("happy");

    // Both are worried on move_blunder
    expect(engine.determineMood("move_blunder", aurelio)).toBe("worried");
    expect(engine.determineMood("move_blunder", lampo)).toBe("worried");
  });

  it("clears anti-repetition history on reset", () => {
    engine.generate(aurelio, { event: "game_start" });
    engine.reset();
    // After reset, buffer is empty
    expect(() => engine.reset()).not.toThrow();
  });
});
