/**
 * Calculates win percentage (0 to 100) from centipawns or mate scores,
 * based on the standard Lichess sigmoid model.
 */
export function cpToWinProb(cp: number): number {
  // Lichess constant: 0.00368208
  const x = -0.00368208 * cp;
  const sigmoid = 2 / (1 + Math.exp(x)) - 1;
  const winPct = 50 + 50 * sigmoid;
  return Math.max(0, Math.min(100, winPct));
}

export function scoreToWinProb(score: { cp?: number; mate?: number }): number {
  if (score.mate !== undefined && score.mate !== 0) {
    if (score.mate > 0) {
      // White/mover is delivering mate; sooner mate is slightly higher certainty
      return Math.max(99.5, 100 - Math.min(10, score.mate) * 0.05);
    } else {
      // White/mover is getting mated
      return Math.min(0.5, Math.abs(score.mate) * 0.05);
    }
  }

  const cp = score.cp ?? 0;
  return cpToWinProb(cp);
}
