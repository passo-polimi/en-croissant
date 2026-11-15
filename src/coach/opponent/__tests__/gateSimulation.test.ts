import { describe, it, expect } from "vitest";
import { Chess, makeUci, parseUci } from "chessops";
import { makeFen } from "chessops/fen";
import { makeSan } from "chessops/san";
import { selectMove, type CandidateMove } from "../selectMove";
import { getCoachById } from "../../personas/registry";

function simulateGame(
  coachId: "lampo" | "aurelio" | "professore",
  elo: number,
  maxPlies: number = 20
): { pgn: string; pliesCount: number; moveList: string[] } {
  const coach = getCoachById(coachId);
  const pos = Chess.default();
  const movesSan: string[] = [];
  const movesUci: string[] = [];

  for (let ply = 0; ply < maxPlies; ply++) {
    const legalMoves: { from: number; to: number }[] = [];
    for (const [from, dests] of pos.allDests()) {
      for (const to of dests) {
        legalMoves.push({ from, to });
      }
    }
    if (legalMoves.length === 0) break; // Checkmate or stalemate

    // Generate candidate moves
    // Simple heuristic eval for mock candidate scoring:
    // piece value difference + positional score
    const candidates: CandidateMove[] = legalMoves.map((m) => {
      const uci = makeUci(m);
      const isCapture = !!pos.board.get(m.to);
      // Rough synthetic centipawns for candidate ranking
      let cp = isCapture ? 15 : 0;
      return { uci, cp };
    });

    // Select move
    const result = selectMove({
      fen: makeFen(pos.toSetup()),
      candidates,
      style: coach.style,
      elo,
      rng: () => 0.1, // Deterministic for test
    });

    const chosenMove = parseUci(result.selectedMove.uci);
    if (!chosenMove) break;

    const san = makeSan(pos, chosenMove);
    movesSan.push(san);
    movesUci.push(result.selectedMove.uci);
    pos.play(chosenMove);
  }

  // Format PGN
  let pgn = `[Event "Coach Mode Phase 2 Gate"]\n`;
  pgn += `[White "${coach.displayName}"]\n`;
  pgn += `[Black "Opponent"]\n`;
  pgn += `[WhiteElo "${elo}"]\n\n`;

  for (let i = 0; i < movesSan.length; i += 2) {
    const moveNum = Math.floor(i / 2) + 1;
    const whiteMove = movesSan[i];
    const blackMove = movesSan[i + 1] ? ` ${movesSan[i + 1]}` : "";
    pgn += `${moveNum}. ${whiteMove}${blackMove} `;
  }

  return { pgn: pgn.trim(), pliesCount: movesSan.length, moveList: movesSan };
}

describe("Phase 2 Gate: 3 Simulated Games across Elo and Personas", () => {
  it("simulates Elo 600 game with Lampo (aggressive)", () => {
    const { pgn, pliesCount } = simulateGame("lampo", 600, 16);
    expect(pliesCount).toBe(16);
    expect(pgn).toContain("[White \"Il Fulmine\"]");
    expect(pgn).toContain("1. ");
  });

  it("simulates Elo 1400 game with Il Professore", () => {
    const { pgn, pliesCount } = simulateGame("professore", 1400, 16);
    expect(pliesCount).toBe(16);
    expect(pgn).toContain("[White \"Il Professore\"]");
    expect(pgn).toContain("1. ");
  });

  it("simulates Elo 2200 game with Aurelio (solid)", () => {
    const { pgn, pliesCount } = simulateGame("aurelio", 2200, 16);
    expect(pliesCount).toBe(16);
    expect(pgn).toContain("[White \"Il Maestro\"]");
    expect(pgn).toContain("1. ");
  });
});
