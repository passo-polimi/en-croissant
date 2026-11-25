import { Chess, makeUci, parseUci } from "chessops";
import { parseFen } from "chessops/fen";
import { scoreToWinProb } from "../analyst/winProb";
import type { StyleProfile } from "../personas/types";
import { getMaxLossTolerance, getSoftmaxTemperature } from "./strength";

export interface CandidateMove {
  uci: string;
  san?: string;
  cp?: number;
  mate?: number;
  pv?: string[];
}

export interface MoveEvaluationDetail {
  uci: string;
  winProb: number;
  styleBonus: number;
  combinedScore: number;
  probability: number;
}

export interface SelectedMoveResult {
  selectedMove: CandidateMove;
  evaluations: MoveEvaluationDetail[];
}

/**
 * Pure function to select an opponent bot move given candidate engine lines,
 * style profile, Elo rating, and an optional injectable RNG.
 */
export function selectMove(params: {
  fen: string;
  candidates: CandidateMove[];
  style: StyleProfile;
  elo: number;
  /**
   * Perspective of the incoming `cp` / `mate` evaluations:
   * - `"white"` (default): En Croissant backend (`parse_uci_attrs`) always normalizes scores to White POV.
   * - `"mover"`: Scores are already from the side-to-move's perspective (used in unit tests).
   */
  scorePerspective?: "white" | "mover";
  rng?: () => number;
}): SelectedMoveResult {
  const {
    fen,
    candidates,
    style,
    elo,
    scorePerspective = "white",
    rng = Math.random,
  } = params;

  if (candidates.length === 0) {
    throw new Error("selectMove requires at least one candidate move");
  }

  // Parse position with chessops
  const setup = parseFen(fen).unwrap();
  const pos = Chess.fromSetup(setup).unwrap();
  const moverColor = pos.turn;

  // Compute win probability for each candidate from the perspective of the mover
  const scoredCandidates = candidates.map((c) => {
    const needsInvert = scorePerspective === "white" && moverColor === "black";
    const cp = c.cp !== undefined && needsInvert ? -c.cp : c.cp;
    const mate = c.mate !== undefined && needsInvert ? -c.mate : c.mate;

    let winProb = scoreToWinProb({ cp, mate });
    winProb = Math.max(0, Math.min(100, winProb));
    return { candidate: c, winProb };
  });

  // Find best candidate
  let bestCandidate = scoredCandidates[0];
  for (const sc of scoredCandidates) {
    if (sc.winProb > bestCandidate.winProb) {
      bestCandidate = sc;
    }
  }

  // Filter candidates by maximum allowed loss tolerance
  const tolerance = getMaxLossTolerance(elo);
  const minAllowedWinProb = bestCandidate.winProb - tolerance;

  const validCandidates = scoredCandidates.filter(
    (sc) => sc.winProb >= minAllowedWinProb
  );

  const pool = validCandidates.length > 0 ? validCandidates : [bestCandidate];

  // Evaluate style features for each candidate in the pool
  const maxStyleInfluence = Math.max(0.5, tolerance * 0.45);

  const evaluated = pool.map((item) => {
    const move = parseUci(item.candidate.uci);
    let rawStyleBonus = 0;

    if (move && "from" in move && "to" in move) {
      const fromPiece = pos.board.get(move.from);
      const targetPiece = pos.board.get(move.to);
      const isCapture = !!targetPiece;

      // Simulate move to check for check and king proximity
      const clone = pos.clone();
      clone.play(move);
      const givesCheck = clone.isCheck();

      // Feature 1: Aggression (captures, checks)
      if (isCapture) {
        rawStyleBonus += (style.aggression - 0.5) * 4.0;
      }
      if (givesCheck) {
        rawStyleBonus += (style.aggression - 0.5) * 3.5;
      }

      // Feature 2: Solidity (quiet moves, castling)
      if (!isCapture && !givesCheck) {
        rawStyleBonus += (style.solidity - 0.5) * 3.0;
      }
      if (fromPiece?.role === "king" && Math.abs(move.from - move.to) === 2) {
        // Castling
        rawStyleBonus += style.solidity * 2.5;
      }

      // Feature 3: Simplification (trading pieces when ahead)
      if (isCapture) {
        if (item.winProb >= 55) {
          rawStyleBonus += (style.simplification - 0.5) * 4.0;
        } else if (item.winProb <= 45) {
          rawStyleBonus -= (style.simplification - 0.5) * 3.0;
        }
      }

      // Feature 4: Risk Taking / Sacrifices
      if (isCapture && targetPiece && fromPiece) {
        // e.g. sacrifice bishop for pawn
        const pieceValues: Record<string, number> = {
          pawn: 1,
          knight: 3,
          bishop: 3,
          rook: 5,
          queen: 9,
          king: 0,
        };
        const fromVal = pieceValues[fromPiece.role] ?? 1;
        const targetVal = pieceValues[targetPiece.role] ?? 1;
        if (fromVal > targetVal) {
          rawStyleBonus += (style.riskTaking - 0.5) * 4.5;
        }
      }
    }

    // Clamp style bonus to not exceed the allowed strength tolerance
    const clampedStyleBonus = Math.max(
      -maxStyleInfluence,
      Math.min(maxStyleInfluence, rawStyleBonus)
    );

    const combinedScore = item.winProb + clampedStyleBonus;

    return {
      candidate: item.candidate,
      winProb: item.winProb,
      styleBonus: +clampedStyleBonus.toFixed(2),
      combinedScore: +combinedScore.toFixed(2),
    };
  });

  // Softmax sampling
  const temperature = getSoftmaxTemperature(style.consistency, elo);

  // For numerical stability, subtract max combinedScore
  let maxScore = evaluated[0].combinedScore;
  for (const ev of evaluated) {
    if (ev.combinedScore > maxScore) maxScore = ev.combinedScore;
  }

  const expScores = evaluated.map((ev) =>
    Math.exp((ev.combinedScore - maxScore) / temperature)
  );
  const sumExp = expScores.reduce((acc, v) => acc + v, 0);

  const evaluations: MoveEvaluationDetail[] = evaluated.map((ev, idx) => ({
    uci: ev.candidate.uci,
    winProb: ev.winProb,
    styleBonus: ev.styleBonus,
    combinedScore: ev.combinedScore,
    probability: +(expScores[idx] / sumExp).toFixed(4),
  }));

  // Sample with RNG
  const r = rng();
  let cumulative = 0;
  let selected = evaluated[0].candidate;

  for (let i = 0; i < evaluations.length; i++) {
    cumulative += evaluations[i].probability;
    if (r <= cumulative) {
      selected = evaluated[i].candidate;
      break;
    }
  }

  return {
    selectedMove: selected,
    evaluations,
  };
}
