import { useCallback, useEffect, useRef } from "react";
import { Chess, makeUci } from "chessops";
import { parseFen } from "chessops/fen";
import { commands, type GoMode } from "@/bindings";
import type { EngineSettings } from "@/utils/engines";
import { queryUciBestMoves } from "../engine/uciQuery";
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
  /** Optional UCI strength throttling when engine natively supports UCI_LimitStrength */
  useNativeUciLimit?: boolean;
  /** Configured UCI engine settings (e.g. WeightsFile, Backend, Threads for Maia/Lc0) */
  engineSettings?: EngineSettings | null;
  /** Optional explicit GoMode override (e.g. { t: "Nodes", c: 1 } for Maia) */
  goModeOverride?: GoMode | null;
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
  useNativeUciLimit = false,
  engineSettings = null,
  goModeOverride = null,
  onBotMove,
}: UseCoachOpponentProps) {
  const timeoutRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activePositionRef = useRef<string>("");

  const cancelPendingTurn = useCallback(() => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    // Always reset active position so takeback + replaying the same move re-triggers the bot
    activePositionRef.current = "";
    commands.stopEngine("coach_opponent", tabId).catch(() => {});
  }, [tabId]);

  useEffect(() => {
    if (!isBotTurn || isGameOver) {
      cancelPendingTurn();
      return;
    }

    const positionId = `${currentFen}:${moveHistoryUci.length}`;
    if (activePositionRef.current === positionId) {
      return;
    }
    activePositionRef.current = positionId;

    const abortController = new AbortController();
    abortRef.current = abortController;
    let isCancelled = false;

    const pickFallbackMove = (): string | null => {
      try {
        const setup = parseFen(currentFen).unwrap();
        const p = Chess.fromSetup(setup).unwrap();
        const legal: { from: number; to: number }[] = [];
        for (const [from, dests] of p.allDests()) {
          for (const to of dests) {
            legal.push({ from, to });
          }
        }
        if (legal.length === 0) return null;
        const chosen = legal[Math.floor(Math.random() * legal.length)];
        return makeUci(chosen);
      } catch {
        return null;
      }
    };

    const playOpponentTurn = async () => {
      // Step 1: Check opening book first
      const bookMove = getBookMove(moveHistoryUci, coach.openings, botColor);
      if (bookMove) {
        const delay = calculateThinkingDelay(coach.style.tempo);
        timeoutRef.current = window.setTimeout(() => {
          if (!isCancelled && !abortController.signal.aborted) {
            onBotMove(bookMove);
          }
        }, delay);
        return;
      }

      // Step 2: Fallback if no engine is configured
      if (!enginePath) {
        const fallbackUci = pickFallbackMove();
        if (fallbackUci) {
          const delay = calculateThinkingDelay(coach.style.tempo);
          timeoutRef.current = window.setTimeout(() => {
            if (!isCancelled && !abortController.signal.aborted) {
              onBotMove(fallbackUci);
            }
          }, delay);
        }
        return;
      }

      // Step 3: Query engine candidate lines via Tauri BestMovesPayload stream
      const searchParams = getEngineSearchParams(elo);
      const extraOptions: Array<{ name: string; value: string }> = [];

      if (engineSettings && engineSettings.length > 0) {
        for (const opt of engineSettings) {
          if (opt.name === "MultiPV" || opt.value === null || opt.value === undefined) continue;
          extraOptions.push({ name: opt.name, value: String(opt.value) });
        }
      }

      if (useNativeUciLimit && goModeOverride?.t !== "Nodes") {
        const clampedUciElo = Math.max(1320, Math.min(3190, elo));
        extraOptions.push(
          { name: "UCI_LimitStrength", value: "true" },
          { name: "UCI_Elo", value: String(clampedUciElo) }
        );
      }

      const resolvedGoMode: GoMode =
        goModeOverride ??
        (searchParams.movetime
          ? { t: "Time", c: searchParams.movetime }
          : { t: "Depth", c: searchParams.depth });
      const singleLineNative = useNativeUciLimit || goModeOverride?.t === "Nodes";

      try {
        // Pause analyst on same tab briefly to avoid CPU contention if running single Stockfish
        await commands.stopEngine("coach_analyst", tabId).catch(() => {});

        const lines = await queryUciBestMoves({
          engineId: "coach_opponent",
          enginePath,
          tabId,
          fen: currentFen,
          moves: [],
          goMode: resolvedGoMode,
          multiPv: singleLineNative ? 1 : searchParams.multiPv,
          extraOptions,
          timeoutMs: 20000,
          signal: abortController.signal,
        });

        if (isCancelled || abortController.signal.aborted) return;

        const candidates: CandidateMove[] = lines
          .filter((l) => l.uciMoves && l.uciMoves.length > 0)
          .map((l) => ({
            uci: l.uciMoves[0],
            san: l.sanMoves?.[0],
            cp: l.score?.value.type === "cp" ? l.score.value.value : undefined,
            mate: l.score?.value.type === "mate" ? l.score.value.value : undefined,
            pv: l.uciMoves,
          }));

        if (candidates.length > 0) {
          const chosenUci = singleLineNative
            ? candidates[0].uci
            : selectMove({
                fen: currentFen,
                candidates,
                style: coach.style,
                elo,
                // En Croissant backend always normalizes scores to White POV
                scorePerspective: "white",
              }).selectedMove.uci;

          const delay = Math.max(150, calculateThinkingDelay(coach.style.tempo) - 180);
          timeoutRef.current = window.setTimeout(() => {
            if (!isCancelled && !abortController.signal.aborted) {
              onBotMove(chosenUci);
            }
          }, delay);
          return;
        }
      } catch {
        // Fallback below
      }

      // Safe fallback if engine failed or returned empty lines
      if (!isCancelled && !abortController.signal.aborted) {
        const fallbackUci = pickFallbackMove();
        if (fallbackUci) {
          onBotMove(fallbackUci);
        }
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
    useNativeUciLimit,
    engineSettings,
    goModeOverride,
    onBotMove,
    cancelPendingTurn,
  ]);

  return {
    cancelPendingTurn,
  };
}
