import { describe, expect, it } from "vitest";
import { aurelioPersona } from "../packs/aurelio";
import { gothamchessPersona } from "../packs/gothamchess";
import { lampoPersona } from "../packs/lampo";
import { professorePersona } from "../packs/professore";
import { coachPersonaSchema } from "../types";

describe("Coach Persona Schema Validation", () => {
  it("validates GothamChess built-in pack successfully", () => {
    const result = coachPersonaSchema.safeParse(gothamchessPersona);
    expect(result.success).toBe(true);
  });

  it("validates Aurelio built-in pack successfully", () => {
    const result = coachPersonaSchema.safeParse(aurelioPersona);
    expect(result.success).toBe(true);
  });

  it("validates Lampo built-in pack successfully", () => {
    const result = coachPersonaSchema.safeParse(lampoPersona);
    expect(result.success).toBe(true);
  });

  it("validates Professore built-in pack successfully", () => {
    const result = coachPersonaSchema.safeParse(professorePersona);
    expect(result.success).toBe(true);
  });

  it("verifies built-in packs provide at least 6 variations for critical events in both it and en", () => {
    const criticalEvents = [
      "move_best",
      "move_inaccuracy",
      "move_mistake",
      "move_blunder",
      "game_win",
      "game_loss",
    ] as const;

    const packs = [
      gothamchessPersona,
      aurelioPersona,
      lampoPersona,
      professorePersona,
    ];

    for (const pack of packs) {
      for (const voice of pack.voices) {
        for (const event of criticalEvents) {
          const lines = voice.lines[event];
          expect(
            lines,
            `Expected ${pack.id} ${voice.lang} to have lines for ${event}`
          ).toBeDefined();
          if (lines) {
            expect(
              lines.length,
              `Expected ${pack.id} ${voice.lang} to have >= 6 lines for ${event}, but got ${lines.length}`
            ).toBeGreaterThanOrEqual(6);
          }
        }
      }
    }
  });

  it("rejects pack with invalid Elo (default > max)", () => {
    const invalid = {
      ...aurelioPersona,
      elo: { min: 1000, max: 1500, default: 1800 },
    };
    const result = coachPersonaSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it("rejects pack with out-of-range style parameter", () => {
    const invalid = {
      ...aurelioPersona,
      style: { ...aurelioPersona.style, aggression: 1.5 },
    };
    const result = coachPersonaSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it("rejects pack with empty voice packs", () => {
    const invalid = {
      ...aurelioPersona,
      voices: [],
    };
    const result = coachPersonaSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it("rejects pack with invalid ID characters", () => {
    const invalid = {
      ...aurelioPersona,
      id: "aurelio with spaces!!",
    };
    const result = coachPersonaSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });
});
