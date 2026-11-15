export interface EngineSearchParams {
  depth: number;
  movetime?: number;
  multiPv: number;
}

/**
 * Maps Elo to engine search parameters.
 */
export function getEngineSearchParams(elo: number): EngineSearchParams {
  const clampedElo = Math.max(400, Math.min(2600, elo));

  if (clampedElo <= 800) {
    return { depth: 4, movetime: 150, multiPv: 4 };
  } else if (clampedElo <= 1100) {
    return { depth: 6, movetime: 200, multiPv: 5 };
  } else if (clampedElo <= 1400) {
    return { depth: 8, movetime: 300, multiPv: 5 };
  } else if (clampedElo <= 1700) {
    return { depth: 10, movetime: 400, multiPv: 5 };
  } else if (clampedElo <= 2000) {
    return { depth: 12, movetime: 500, multiPv: 4 };
  } else {
    return { depth: 14, movetime: 600, multiPv: 4 };
  }
}

/**
 * Returns the maximum tolerated win percentage loss (0..100) compared to the best candidate move.
 * At lower Elo, the bot is allowed to pick visibly sub-optimal or stylistic moves.
 * At high Elo (2000+), tolerance drops towards 0, ensuring near-engine perfection.
 */
export function getMaxLossTolerance(elo: number): number {
  const clamped = Math.max(600, Math.min(2400, elo));
  // Linear interpolation: Elo 600 -> 18% tolerance, Elo 2200 -> 1.0% tolerance
  const ratio = (2200 - clamped) / (2200 - 600);
  const tol = 1.0 + Math.max(0, Math.min(1, ratio)) * 17.0;
  return +tol.toFixed(2);
}

/**
 * Returns the softmax temperature for move selection based on consistency and Elo.
 * Lower temperature = picks highest evaluated move almost deterministically.
 * Higher temperature = samples more probabilistically among allowed candidate moves.
 */
export function getSoftmaxTemperature(consistency: number, elo: number): number {
  const clampedConsistency = Math.max(0.1, Math.min(1.0, consistency));
  const eloFactor = Math.max(0.2, Math.min(1.0, (2400 - elo) / 1800));

  // Base temperature between 0.1 and 1.5
  const temp = (1.1 - clampedConsistency * 0.9) * eloFactor;
  return Math.max(0.08, Math.min(1.4, temp));
}

/**
 * Calculates a human-like thinking delay in milliseconds based on tempo (0..1)
 * and optional random jitter.
 */
export function calculateThinkingDelay(
  tempo: number,
  rng: () => number = Math.random
): number {
  const clampedTempo = Math.max(0.1, Math.min(1.0, tempo));
  // tempo 1.0 (very fast) -> ~400-800ms
  // tempo 0.0 (very slow) -> ~1800-3000ms
  const base = 2200 - clampedTempo * 1600;
  const jitter = (rng() - 0.5) * 500;
  return Math.max(350, Math.round(base + jitter));
}
