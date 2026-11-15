import { useEffect, useRef, useState } from "react";
import { commands, type BestMoves } from "@/bindings";

export interface AnalysisSnapshot {
  positionId: string;
  fen: string;
  bestLines: BestMoves[];
  topMoveUci?: string;
  eval?: { cp?: number; mate?: number };
}

export interface UseCoachAnalystProps {
  tabId: string;
  enginePath: string;
  currentFen: string;
  positionId: string;
  enabled: boolean;
  depth?: number;
}

export function useCoachAnalyst({
  tabId,
  enginePath,
  currentFen,
  positionId,
  enabled,
  depth = 12,
}: UseCoachAnalystProps) {
  const [currentAnalysis, setCurrentAnalysis] = useState<AnalysisSnapshot | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const activePositionRef = useRef<string>(positionId);

  useEffect(() => {
    activePositionRef.current = positionId;
    if (!enabled || !enginePath || !currentFen) {
      setCurrentAnalysis(null);
      setIsAnalyzing(false);
      return;
    }

    let isCancelled = false;
    setIsAnalyzing(true);

    const runAnalysis = async () => {
      try {
        const res = await commands.getBestMoves(
          "coach_analyst",
          enginePath,
          tabId,
          {
            t: "Depth",
            c: depth,
          },
          {
            fen: currentFen,
            moves: [],
            extraOptions: [
              {
                name: "MultiPV",
                value: "3",
              },
            ],
          }
        );

        if (isCancelled || activePositionRef.current !== positionId) {
          return;
        }

        if (res.status === "ok" && res.data && res.data[1]?.length > 0) {
          const lines = res.data[1];
          const top = lines[0];
          const topMoveUci = top?.uciMoves?.[0];
          const score = top?.score?.value;

          setCurrentAnalysis({
            positionId,
            fen: currentFen,
            bestLines: lines,
            topMoveUci,
            eval: score
              ? {
                  cp: score.type === "cp" ? score.value : undefined,
                  mate: score.type === "mate" ? score.value : undefined,
                }
              : undefined,
          });
        }
      } catch (err) {
        console.error("Coach analyst error:", err);
      } finally {
        if (!isCancelled && activePositionRef.current === positionId) {
          setIsAnalyzing(false);
        }
      }
    };

    runAnalysis();

    return () => {
      isCancelled = true;
      // Stop the coach_analyst engine search gracefully
      commands.stopEngine("coach_analyst", tabId).catch(() => {});
    };
  }, [tabId, enginePath, currentFen, positionId, enabled, depth]);

  return {
    analysis: currentAnalysis,
    isAnalyzing,
  };
}
