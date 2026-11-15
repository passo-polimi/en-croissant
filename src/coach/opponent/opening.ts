import { Chess, makeUci, parseUci } from "chessops";
import { parseSan } from "chessops/san";
import type { CoachOpenings } from "../personas/types";

/**
 * Checks if the current move history matches the coach's opening repertoire.
 * Returns the candidate book move in UCI format, or null if off-book.
 */
export function getBookMove(
  moveHistoryUci: string[],
  openings?: CoachOpenings,
  coachColor: "white" | "black" = "white"
): string | null {
  if (!openings) return null;

  const currentPly = moveHistoryUci.length;

  // Determine line to follow
  let bookSanLine: string[] | undefined;

  if (coachColor === "white") {
    // Coach is White: plies 0, 2, 4, etc.
    if (currentPly % 2 !== 0) return null; // Not White's turn
    bookSanLine = openings.asWhite;
  } else {
    // Coach is Black: plies 1, 3, 5, etc.
    if (currentPly % 2 !== 1) return null; // Not Black's turn
    if (openings.asBlack && moveHistoryUci.length >= 1) {
      // Determine what White played first
      const firstWhiteMove = moveHistoryUci[0];
      // Convert to SAN e.g. "e4", "d4", "c4", "Nf3"
      const tempPos = Chess.default();
      const m = parseUci(firstWhiteMove);
      if (m) {
        if (openings.asBlack[firstWhiteMove]) {
          bookSanLine = openings.asBlack[firstWhiteMove];
        } else {
          // Check common first move SANs
          if (firstWhiteMove === "e2e4" && openings.asBlack["e4"]) {
            bookSanLine = openings.asBlack["e4"];
          } else if (firstWhiteMove === "d2d4" && openings.asBlack["d4"]) {
            bookSanLine = openings.asBlack["d4"];
          } else if (openings.asBlack["default"]) {
            bookSanLine = openings.asBlack["default"];
          }
        }
      }
    }
  }

  if (!bookSanLine || bookSanLine.length === 0) return null;

  // Replay book SAN line on a clean board to verify match with moveHistoryUci
  const pos = Chess.default();
  const bookUcis: string[] = [];

  for (const san of bookSanLine) {
    const move = parseSan(pos, san);
    if (!move) break;
    bookUcis.push(makeUci(move));
    pos.play(move);
  }

  // Check if current history is a strict prefix of book moves
  for (let i = 0; i < currentPly; i++) {
    if (bookUcis[i] !== moveHistoryUci[i]) {
      return null; // Deviated from book
    }
  }

  // Return the next book move if available
  if (currentPly < bookUcis.length) {
    return bookUcis[currentPly];
  }

  return null;
}
