import { Chess, makeUci } from "chessops";
import { parseSan } from "chessops/san";
import type { CoachOpenings, OpeningLine } from "../personas/types";

export interface BookLookupResult {
  uci: string;
  openingName?: string;
}

function replaySanToUcis(bookSanLine: string[]): string[] {
  const pos = Chess.default();
  const bookUcis: string[] = [];

  for (const san of bookSanLine) {
    const move = parseSan(pos, san);
    if (!move) break;
    bookUcis.push(makeUci(move));
    pos.play(move);
  }
  return bookUcis;
}

function findMatchingLines(
  moveHistoryUci: string[],
  candidates: OpeningLine[]
): Array<{ uci: string; name: string; weight: number }> {
  const currentPly = moveHistoryUci.length;
  const matches: Array<{ uci: string; name: string; weight: number }> = [];

  for (const line of candidates) {
    const ucis = replaySanToUcis(line.moves);
    if (currentPly >= ucis.length) continue;

    let prefixOk = true;
    for (let i = 0; i < currentPly; i++) {
      if (ucis[i] !== moveHistoryUci[i]) {
        prefixOk = false;
        break;
      }
    }

    if (prefixOk) {
      matches.push({
        uci: ucis[currentPly],
        name: line.name,
        weight: line.weight ?? 1,
      });
    }
  }

  return matches;
}

function pickWeightedMatch(
  matches: Array<{ uci: string; name: string; weight: number }>,
  rng: () => number
): BookLookupResult | null {
  if (matches.length === 0) return null;
  if (matches.length === 1) {
    return { uci: matches[0].uci, openingName: matches[0].name };
  }

  const totalWeight = matches.reduce((sum, m) => sum + m.weight, 0);
  let target = rng() * totalWeight;
  for (const match of matches) {
    target -= match.weight;
    if (target <= 0) {
      return { uci: match.uci, openingName: match.name };
    }
  }
  return { uci: matches[0].uci, openingName: matches[0].name };
}

/**
 * Checks if the current move history matches the coach's opening repertoire
 * (supporting both legacy single-line `asWhite`/`asBlack` and weighted multi-line
 * `asWhiteLines`/`asBlackLines`). Returns next book move in UCI + optional opening name.
 */
export function getBookMoveDetailed(
  moveHistoryUci: string[],
  openings?: CoachOpenings,
  coachColor: "white" | "black" = "white",
  rng: () => number = Math.random
): BookLookupResult | null {
  if (!openings) return null;
  const currentPly = moveHistoryUci.length;

  if (coachColor === "white") {
    if (currentPly % 2 !== 0) return null;

    if (openings.asWhiteLines && openings.asWhiteLines.length > 0) {
      const matches = findMatchingLines(moveHistoryUci, openings.asWhiteLines);
      if (matches.length > 0) {
        return pickWeightedMatch(matches, rng);
      }
    }

    if (openings.asWhite && openings.asWhite.length > 0) {
      const ucis = replaySanToUcis(openings.asWhite);
      if (currentPly < ucis.length) {
        let match = true;
        for (let i = 0; i < currentPly; i++) {
          if (ucis[i] !== moveHistoryUci[i]) {
            match = false;
            break;
          }
        }
        if (match) return { uci: ucis[currentPly] };
      }
    }
    return null;
  }

  // Coach is Black (plies 1, 3, 5...)
  if (currentPly % 2 !== 1 || moveHistoryUci.length < 1) return null;
  const firstWhiteUci = moveHistoryUci[0];
  const whiteKeyCandidates = [
    firstWhiteUci,
    firstWhiteUci === "e2e4" ? "e4" : undefined,
    firstWhiteUci === "d2d4" ? "d4" : undefined,
    firstWhiteUci === "c2c4" ? "c4" : undefined,
    firstWhiteUci === "g1f3" ? "Nf3" : undefined,
    "default",
  ].filter((k): k is string => !!k);

  if (openings.asBlackLines) {
    for (const key of whiteKeyCandidates) {
      const lines = openings.asBlackLines[key];
      if (lines && lines.length > 0) {
        // Notice: `asBlackLines` stores Black responses starting AFTER White's first move or full line.
        // Normalize both: if line starts with Black move (e.g. "c6"), prepend White's first move when checking!
        const normalizedLines: OpeningLine[] = lines.map((l) => {
          const testReplay = replaySanToUcis(l.moves);
          if (testReplay[0] === firstWhiteUci) {
            return l;
          }
          // Line starts with Black's reply: reconstruct first White SAN from UCI
          const p = Chess.default();
          const firstSan =
            firstWhiteUci === "e2e4"
              ? "e4"
              : firstWhiteUci === "d2d4"
                ? "d4"
                : firstWhiteUci === "c2c4"
                  ? "c4"
                  : firstWhiteUci === "g1f3"
                    ? "Nf3"
                    : undefined;
          if (!firstSan || !parseSan(p, firstSan)) return l;
          return { ...l, moves: [firstSan, ...l.moves] };
        });

        const matches = findMatchingLines(moveHistoryUci, normalizedLines);
        if (matches.length > 0) {
          return pickWeightedMatch(matches, rng);
        }
      }
    }
  }

  if (openings.asBlack) {
    for (const key of whiteKeyCandidates) {
      const bookSanLine = openings.asBlack[key];
      if (bookSanLine && bookSanLine.length > 0) {
        let ucis = replaySanToUcis(bookSanLine);
        if (ucis[0] !== firstWhiteUci) {
          const firstSan =
            firstWhiteUci === "e2e4"
              ? "e4"
              : firstWhiteUci === "d2d4"
                ? "d4"
                : firstWhiteUci === "c2c4"
                  ? "c4"
                  : firstWhiteUci === "g1f3"
                    ? "Nf3"
                    : undefined;
          if (firstSan) {
            ucis = replaySanToUcis([firstSan, ...bookSanLine]);
          }
        }
        if (currentPly < ucis.length) {
          let match = true;
          for (let i = 0; i < currentPly; i++) {
            if (ucis[i] !== moveHistoryUci[i]) {
              match = false;
              break;
            }
          }
          if (match) return { uci: ucis[currentPly] };
        }
      }
    }
  }

  return null;
}

/**
 * Legacy helper returning just the UCI string or null.
 */
export function getBookMove(
  moveHistoryUci: string[],
  openings?: CoachOpenings,
  coachColor: "white" | "black" = "white",
  rng: () => number = Math.random
): string | null {
  return getBookMoveDetailed(moveHistoryUci, openings, coachColor, rng)?.uci ?? null;
}
