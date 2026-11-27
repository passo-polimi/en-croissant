import { isMaiaEngine, type EngineSettings } from "@/utils/engines";
import type { CoachPersona } from "../personas/types";

export interface EngineCandidateLike {
  id: string;
  name: string;
  elo?: number | null;
  settings?: EngineSettings | null;
}

function extractMaiaElo(engine: EngineCandidateLike): number {
  if (typeof engine.elo === "number" && engine.elo > 0) {
    return engine.elo;
  }
  const match = engine.name.match(/\b(1[1-9]00|2[0-4]00)\b/);
  return match ? Number.parseInt(match[1], 10) : 1500;
}

/**
 * Resolves which local engine should power the bot opponent for a given Coach and target Elo.
 * - Explicit user selection (non-"auto") always wins.
 * - When set to "auto" and `coach.preferredEngine === "maia"`, picks the installed Maia engine
 *   whose Elo weight is closest to the requested Elo slider (e.g. Maia 1100 / 1500 / 1900).
 * - Falls back cleanly to Stockfish (or the first non-human engine) if Maia is not installed.
 */
export function resolvePreferredOpponentEngine<T extends EngineCandidateLike>(
  localEngines: T[],
  coach: Pick<CoachPersona, "preferredEngine">,
  targetElo: number,
  explicitEngineId?: string
): T | undefined {
  if (localEngines.length === 0) return undefined;

  if (explicitEngineId && explicitEngineId !== "auto") {
    const chosen = localEngines.find((e) => e.id === explicitEngineId);
    if (chosen) return chosen;
  }

  if (coach.preferredEngine === "maia") {
    const maiaEngines = localEngines.filter((e) => isMaiaEngine(e));
    if (maiaEngines.length > 0) {
      let best = maiaEngines[0];
      let bestDiff = Math.abs(extractMaiaElo(best) - targetElo);
      for (let i = 1; i < maiaEngines.length; i++) {
        const diff = Math.abs(extractMaiaElo(maiaEngines[i]) - targetElo);
        if (diff < bestDiff) {
          best = maiaEngines[i];
          bestDiff = diff;
        }
      }
      return best;
    }
  }

  const stockfish = localEngines.find((e) =>
    e.name.toLowerCase().includes("stockfish")
  );
  if (stockfish) return stockfish;

  const nonHuman = localEngines.find((e) => {
    const lower = e.name.toLowerCase();
    return !isMaiaEngine(e) && !lower.includes("lc0") && !lower.includes("rodent");
  });
  return nonHuman ?? localEngines[0];
}
