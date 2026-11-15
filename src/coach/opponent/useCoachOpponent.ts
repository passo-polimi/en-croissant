import { useCallback, useEffect, useRef } from "react";
import { Chess, makeUci } from "chessops";
import { parseFen } from "chessops/fen";
import { commands } from "@/bindings";
import type { CoachPersona } from "../personas/types";
import { getBookMove } from "./opening";
import { selectMove, type CandidateMove } from "./selectMove";
import { calculateThinkingDelay, getEngineSearchParams } from "./strength";

export interface UseCoachOpponentProps {
  tabId: string;
  enginePath: string;
  coach: CoachPersona;
  elo: number;
  currentFen: string;
  moveHistoryUci: string[];
  isBotTurn: boolean;
  isGameOver: boolean;
  botColor: "white" | "black";
  onBotMove: (uci: string) => void;
}

export function useCoachOpponent({
  tabId,
  enginePath,
  coach,
  elo,
  currentFen,
  moveHistoryUci,
  isBotTurn,
  isGameOver,
  botColor,
  onBotMove,
}: UseCoachOpponentProps) {
  const timeoutRef = useRef<number | null>(null);
  const activePositionRef = useRef<string>("");

  const cancelPendingTurn = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    commands.stopEngine("coach_opponent", tabId).catch(() => {});
  }, [tabId]);

  useEffect(() => {
    if (!isBotTurn || isGameOver) {
      cancelPendingTurn();
      return;
    }

    // Guard against re-triggering for the exact same position
    const positionId = `${currentFen}:${moveHistoryUci.length}`;
    if (activePositionRef.current === positionId) {
      return;
    }
    activePositionRef.current = positionId;

    let isCancelled = false;

    const playOpponentTurn = async () => {
      // Step 1: Check opening book first
      const bookMove = getBookMove(moveHistoryUci, coach.openings, botColor);
      if (bookMove) {
        const delay = calculateThinkingDelay(coach.style.tempo);
        timeoutRef.current = window.setTimeout(() => {
          if (!isCancelled) {
            onBotMove(bookMove);
          }
        }, delay);
        return;
      }

      // Step 2: Fallback if no engine is configured
      if (!enginePath) {
        try {
          const setup = parseFen(currentFen).unwrap();
          const p = Chess.fromSetup(setup).unwrap();
          const legal: { from: number; to: number }[] = [];
          for (const [from, dests] of p.allDests()) {
            for (const to of dests) {
              legal.push({ from, to });
            }
          }
          if (legal.length > 0) {
            const chosen = legal[Math.floor(Math.random() * legal.length)];
            const delay = calculateThinkingDelay(coach.style.tempo);
            timeoutRef.current = window.setTimeout(() => {
              if (!isCancelled) {
                onBotMove(makeUci(chosen));
              }
            }, delay);
          }
        } catch {}
        return;
      }

      // Step 2: Query engine candidate lines via MultiPV
      const searchParams = getEngineSearchParams(elo);

      try {
        const res = await commands.getBestMoves(
          "coach_opponent",
          enginePath,
          tabId,
          {
            t: "Depth",
            c: searchParams.depth,
          },
          {
            fen: currentFen,
            moves: [],
            extraOptions: [
              {
                name: "MultiPV",
                value: searchParams.multiPv.toString(),
              },
            ],
          }
        );

        if (isCancelled) return;

        if (res.status === "ok" && res.data && res.data[1]?.length > 0) {
          const lines = res.data[1];
          const candidates: CandidateMove[] = lines
            .filter((l) => l.uciMoves && l.uciMoves.length > 0)
            .map((l) => ({
              uci: l.uciMoves[0],
              cp: l.score?.value.type === "cp" ? l.score.value.value : undefined,
              mate: l.score?.value.type === "mate" ? l.score.value.value : undefined,
              pv: l.uciMoves,
            }));

          if (candidates.length > 0) {
            const { selectedMove } = selectMove({
              fen: currentFen,
              candidates,
              style: coach.style,
              elo,
            });

            const delay = calculateThinkingDelay(coach.style.tempo);
            timeoutRef.current = window.setTimeout(() => {
              if (!isCancelled) {
                onBotMove(selectedMove.uci);
              }
            }, delay);
            return;
          }
        }
      } catch {
        // Fallback or error handled gracefully
      }
    };

    playOpponentTurn();

    return () => {
      isCancelled = true;
      cancelPendingTurn();
    };
  }, [
    isBotTurn,
    isGameOver,
    currentFen,
    moveHistoryUci,
    coach,
    elo,
    enginePath,
    tabId,
    botColor,
    onBotMove,
    cancelPendingTurn,
  ]);

  return {
    cancelPendingTurn,
  };
}
