import { useCallback, useEffect, useRef, useState } from "react";
import { commands, type BestMoves, type Score } from "@/bindings";
import { queryUciBestMoves } from "../engine/uciQuery";

export interface AnalysisSnapshot {
  positionId: string;
  fen: string;
  bestLines: BestMoves[];
  topMoveUci?: string;
  topMoveSan?: string;
  /** Score is always normalized to White POV (consistent with src-tauri/src/chess.rs). */
  score?: Score;
  eval?: { cp?: number; mate?: number };
  progress: number;
}

export interface UseCoachAnalystProps {
  tabId: string;
  enginePath: string;
  currentFen: string;
  positionId: string;
  enabled: boolean;
  depth?: number;
  onScoreUpdate?: (positionId: string, score: Score, bestLines: BestMoves[], progress: number) => void;
}

function linesToSnapshot(
  positionId: string,
  fen: string,
  lines: BestMoves[],
  progress: number
): AnalysisSnapshot {
  const top = lines[0];
  const scoreObj = top?.score;
  const val = scoreObj?.value;

  return {
    positionId,
    fen,
    bestLines: lines,
    topMoveUci: top?.uciMoves?.[0],
    topMoveSan: top?.sanMoves?.[0],
    score: scoreObj,
    eval: val
      ? {
          cp: val.type === "cp" ? val.value : undefined,
          mate: val.type === "mate" ? val.value : undefined,
        }
      : undefined,
    progress,
  };
}

export function useCoachAnalyst({
  tabId,
  enginePath,
  currentFen,
  positionId,
  enabled,
  depth = 12,
  onScoreUpdate,
}: UseCoachAnalystProps) {
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisSnapshot | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

  const activePositionRef = useRef<string>(positionId);
  const cacheRef = useRef<Map<string, AnalysisSnapshot>>(new Map());
  const onScoreUpdateRef = useRef(onScoreUpdate);
  onScoreUpdateRef.current = onScoreUpdate;

  // Think-ahead continuous analysis on the currently viewed position
  useEffect(() => {
    activePositionRef.current = positionId;
    if (!enabled || !enginePath || !currentFen) {
      setIsAnalyzing(false);
      return;
    }

    const cached = cacheRef.current.get(currentFen);
    if (cached && cached.progress >= 100) {
      setCurrentAnalysis({ ...cached, positionId });
      if (cached.score) {
        onScoreUpdateRef.current?.(positionId, cached.score, cached.bestLines, cached.progress);
      }
      setIsAnalyzing(false);
      return;
    }

    const abortController = new AbortController();
    let isCancelled = false;
    setIsAnalyzing(true);

    const runAnalysis = async () => {
      try {
        const finalLines = await queryUciBestMoves({
          engineId: "coach_analyst",
          enginePath,
          tabId,
          fen: currentFen,
          moves: [],
          goMode: { t: "Depth", c: depth },
          multiPv: 3,
          timeoutMs: 10000,
          signal: abortController.signal,
          onProgress: (lines, progress) => {
            if (isCancelled || activePositionRef.current !== positionId) return;
            const snapshot = linesToSnapshot(positionId, currentFen, lines, progress);
            cacheRef.current.set(currentFen, snapshot);
            setCurrentAnalysis(snapshot);
            if (snapshot.score) {
              onScoreUpdateRef.current?.(positionId, snapshot.score, lines, progress);
            }
          },
        });

        if (isCancelled || activePositionRef.current !== positionId) return;
        if (finalLines.length > 0) {
          const snapshot = linesToSnapshot(positionId, currentFen, finalLines, 100);
          cacheRef.current.set(currentFen, snapshot);
          setCurrentAnalysis(snapshot);
          if (snapshot.score) {
            onScoreUpdateRef.current?.(positionId, snapshot.score, finalLines, 100);
          }
        }
      } catch (err) {
        console.error("Coach analyst error:", err);
      } finally {
        if (activePositionRef.current === positionId) {
          setIsAnalyzing(false);
        }
      }
    };

    runAnalysis();

    return () => {
      isCancelled = true;
      abortController.abort();
      setIsAnalyzing(false);
      commands.stopEngine("coach_analyst", tabId).catch(() => {});
    };
  }, [tabId, enginePath, currentFen, positionId, enabled, depth]);

  /**
   * Runs a quick synchronous-style evaluation on an arbitrary FEN (e.g., right after a move
   * is played) and caches the result so move classification & eval bar update immediately.
   */
  const evaluateFenQuick = useCallback(
    async (
      fen: string,
      options?: { movetimeMs?: number; depth?: number; multiPv?: number; signal?: AbortSignal }
    ): Promise<AnalysisSnapshot | null> => {
      if (!enginePath || !fen) return null;

      const cached = cacheRef.current.get(fen);
      if (cached && cached.progress >= 100) {
        return cached;
      }

      const goMode = options?.depth
        ? { t: "Depth" as const, c: options.depth }
        : { t: "Time" as const, c: options?.movetimeMs ?? 280 };

      const lines = await queryUciBestMoves({
        engineId: "coach_analyst",
        enginePath,
        tabId,
        fen,
        moves: [],
        goMode,
        multiPv: options?.multiPv ?? 2,
        timeoutMs: 6000,
        signal: options?.signal,
      });

      if (lines.length === 0) return null;
      const snapshot = linesToSnapshot(fen, fen, lines, 100);
      cacheRef.current.set(fen, snapshot);
      return snapshot;
    },
    [enginePath, tabId]
  );

  const getCachedAnalysis = useCallback((fen: string): AnalysisSnapshot | null => {
    return cacheRef.current.get(fen) ?? null;
  }, []);

  return {
    analysis: currentAnalysis,
    isAnalyzing,
    evaluateFenQuick,
    getCachedAnalysis,
  };
}
