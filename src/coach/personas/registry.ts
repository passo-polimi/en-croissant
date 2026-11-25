import { aurelioPersona } from "./packs/aurelio";
import { gothamchessPersona } from "./packs/gothamchess";
import { lampoPersona } from "./packs/lampo";
import { professorePersona } from "./packs/professore";
import { coachPersonaSchema, type CoachPersona } from "./types";

export const BUILTIN_COACHES: CoachPersona[] = [
  gothamchessPersona,
  aurelioPersona,
  lampoPersona,
  professorePersona,
];

export const DEFAULT_COACH_ID = "gothamchess";

/**
 * Validates any raw object against the CoachPersona Zod schema.
 */
export function validatePersonaPack(json: unknown): {
  success: boolean;
  data?: CoachPersona;
  error?: string;
} {
  const result = coachPersonaSchema.safeParse(json);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return {
    success: false,
    error: result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; "),
  };
}

/**
 * Merges built-in coach personas with user-provided packs.
 * User packs with duplicate IDs will take precedence, marked as isCustom.
 */
export function mergeCoachPersonas(
  userPacks: CoachPersona[] = []
): CoachPersona[] {
  const map = new Map<string, CoachPersona>();

  for (const coach of BUILTIN_COACHES) {
    map.set(coach.id, coach);
  }

  for (const userCoach of userPacks) {
    map.set(userCoach.id, {
      ...userCoach,
      isCustom: true,
    });
  }

  return Array.from(map.values());
}

/**
 * Retrieves a coach by ID from the merged registry, defaulting to GothamChess if not found.
 */
export function getCoachById(
  id: string,
  userPacks: CoachPersona[] = []
): CoachPersona {
  const all = mergeCoachPersonas(userPacks);
  const found = all.find((c) => c.id === id);
  return found ?? gothamchessPersona;
}
