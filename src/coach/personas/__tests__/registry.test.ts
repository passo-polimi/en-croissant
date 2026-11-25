import { describe, expect, it } from "vitest";
import { getBookMoveDetailed } from "../../opponent/opening";
import { gothamchessPersona } from "../packs/gothamchess";
import {
  BUILTIN_COACHES,
  DEFAULT_COACH_ID,
  getCoachById,
  mergeCoachPersonas,
  validatePersonaPack,
} from "../registry";
import type { CoachPersona } from "../types";

describe("Coach Persona Registry", () => {
  it("contains 4 built-in coaches including GothamChess", () => {
    expect(BUILTIN_COACHES.length).toBe(4);
    const ids = BUILTIN_COACHES.map((c) => c.id);
    expect(ids).toContain("gothamchess");
    expect(ids).toContain("aurelio");
    expect(ids).toContain("lampo");
    expect(ids).toContain("professore");
  });

  it("retrieves the default coach (GothamChess) correctly", () => {
    const coach = getCoachById(DEFAULT_COACH_ID);
    expect(coach.id).toBe("gothamchess");
    expect(coach.displayName).toBe("GothamChess");
  });

  it("falls back to default coach if ID is unknown", () => {
    const coach = getCoachById("non_existent_coach");
    expect(coach.id).toBe(DEFAULT_COACH_ID);
  });

  it("merges user-defined packs without mutating built-ins", () => {
    const customCoach: CoachPersona = {
      ...BUILTIN_COACHES[0],
      id: "custom_tactician",
      displayName: "Custom Tactician",
    };

    const merged = mergeCoachPersonas([customCoach]);
    expect(merged.length).toBe(5);
    const found = merged.find((c) => c.id === "custom_tactician");
    expect(found).toBeDefined();
    expect(found?.isCustom).toBe(true);
  });

  it("allows user pack to override built-in coach by ID with isCustom flag", () => {
    const customGotham: CoachPersona = {
      ...BUILTIN_COACHES[0],
      displayName: "Custom Gotham Modified",
    };

    const merged = mergeCoachPersonas([customGotham]);
    expect(merged.length).toBe(4);
    const found = merged.find((c) => c.id === "gothamchess");
    expect(found?.displayName).toBe("Custom Gotham Modified");
    expect(found?.isCustom).toBe(true);
  });

  it("validates valid persona JSON via validatePersonaPack", () => {
    const valid = validatePersonaPack(BUILTIN_COACHES[0]);
    expect(valid.success).toBe(true);
    expect(valid.data?.id).toBe("gothamchess");
  });

  it("returns error string on invalid persona JSON via validatePersonaPack", () => {
    const invalid = validatePersonaPack({ id: "broken" });
    expect(invalid.success).toBe(false);
    expect(invalid.error).toBeDefined();
  });

  it("supports weighted multi-line openings for GothamChess (Caro-Kann, London, Vienna)", () => {
    // As Black against 1. e4 -> plays Caro-Kann (c7c6)
    const blackReply = getBookMoveDetailed(["e2e4"], gothamchessPersona.openings, "black", () => 0.1);
    expect(blackReply?.uci).toBe("c7c6");
    expect(blackReply?.openingName).toContain("Caro-Kann");

    // As White -> picks Vienna (e2e4) on low rng and London (d2d4) on mid rng
    const whiteVienna = getBookMoveDetailed([], gothamchessPersona.openings, "white", () => 0.1);
    expect(whiteVienna?.uci).toBe("e2e4");
    const whiteLondon = getBookMoveDetailed([], gothamchessPersona.openings, "white", () => 0.5);
    expect(whiteLondon?.uci).toBe("d2d4");
  });
});
