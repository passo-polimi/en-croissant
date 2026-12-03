import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  Box,
  Button,
  Group,
  Paper,
  Portal,
  Stack,
  Tabs,
  Text,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconArrowBack,
  IconCheck,
  IconInfoCircle,
  IconListNumbers,
  IconRotateClockwise,
  IconSparkles,
} from "@tabler/icons-react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useStore } from "zustand";
import { Chess, makeSquare, makeUci, parseUci } from "chessops";
import { makeFen, parseFen } from "chessops/fen";
import { makeSan } from "chessops/san";
import { commands, type Score } from "@/bindings";
import {
  activeTabAtom,
  currentEvalOpenAtom,
  currentShowCommentsAtom,
  enginesAtom,
  tabsAtom,
} from "@/state/atoms";
import {
  selectedCoachIdAtom,
  coachAssistanceLevelAtom,
  coachEloAtom,
  coachTtsEnabledAtom,
  coachShowAllBadgesAtom,
  coachShowBotBadgesAtom,
  coachShowEngineArrowsAtom,
  coachTabSessionFamily,
  coachUserPacksAtom,
  coachUserPackWarningsAtom,
} from "../state/coach";
import {
  buildMoveReviewKey,
  computeTakebackTargetPath,
  deriveCoachStatsFromMainline,
  getMainlineInfo,
  type MoveReviewEntry,
} from "../state/coachReview";
import { getCoachById, mergeCoachPersonas } from "../personas/registry";
import { loadUserCoachPacks } from "../personas/loadUserPacks";
import type { AssistanceLevel, CoachPersona, Mood } from "../personas/types";
import { getBookMoveDetailed } from "../opponent/opening";
import { resolvePreferredOpponentEngine } from "../opponent/selectEngine";
import { useCoachOpponent } from "../opponent/useCoachOpponent";
import { useCoachAnalyst } from "../analyst/useCoachAnalyst";
import {
  classifyMove,
  detectMaterialSacrifice,
  scoreToMoverWinProb,
} from "../analyst/classifyMove";
import { classificationToAnnotation } from "../analyst/badges";
import { explain, type ExplanationResult } from "../analyst/explain";
import { generateHint } from "../analyst/hints";
import { defaultCommentaryEngine } from "../commentary/engine";
import { coachTTS } from "../commentary/tts";
import { TreeStateContext } from "@/components/common/TreeStateContext";
import Board from "@/components/boards/Board";
import BoardControls from "@/components/boards/BoardControls";
import { MobileBoardTabsShell } from "@/components/boards/MobileBoardTabsShell";
import GameNotation from "@/components/common/GameNotation";
import MoveControls from "@/components/common/MoveControls";
import { getPGN, getOpening } from "@/utils/chess";
import { swapMove } from "@/utils/chessops";
import { isMaiaEngine, MAIA_DEFAULT_GO_MODE } from "@/utils/engines";
import { createTab as openAnalysisTab } from "@/utils/tabs";
import { getNodeAtPath } from "@/utils/treeReducer";
import { CoachPanel } from "./CoachPanel";
import { CoachSetupDialog, type CoachGameConfig } from "./CoachSetupDialog";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import { engineHealthAtom, verifyEngineHealth } from "@/utils/engineHealth";
import { EngineNoticeOverlay, type EngineNoticeReason } from "./EngineNoticeOverlay";
import { CoachSummary, type EvalChartPoint, type KeyMoment } from "./CoachSummary";

export interface BoardCoachProps {
  tabId: string;
}

export const BoardCoach: React.FC<BoardCoachProps> = ({ tabId }) => {
  const store = useContext(TreeStateContext)!;
  const root = useStore(store, (s) => s.root);
  const position = useStore(store, (s) => s.position);
  const currentNode = useStore(store, (s) => s.currentNode());
  const storeMakeMove = useStore(store, (s) => s.makeMove);
  const replaceShapes = useStore(store, (s) => s.replaceShapes);
  const clearShapes = useStore(store, (s) => s.clearShapes);
  const setScoreAtPath = useStore(store, (s) => s.setScoreAtPath);
  const setAnnotationAtPath = useStore(store, (s) => s.setAnnotationAtPath);
  const truncateAfterPath = useStore(store, (s) => s.truncateAfterPath);
  const goToMove = useStore(store, (s) => s.goToMove);
  const goToEnd = useStore(store, (s) => s.goToEnd);
  const resetTree = useStore(store, (s) => s.reset);
  const headers = useStore(store, (s) => s.headers);
  const setHeaders = useStore(store, (s) => s.setHeaders);
  const setResult = useStore(store, (s) => s.setResult);
  const boardRef = useRef<HTMLDivElement | null>(null);

  const [, setTabs] = useAtom(tabsAtom);
  const setActiveTab = useSetAtom(activeTabAtom);
  const engines = useAtomValue(enginesAtom);

  // Ensure EvalBar and move badges are enabled by default in Coach Mode
  const [, setEvalOpen] = useAtom(currentEvalOpenAtom);
  const [, setShowComments] = useAtom(currentShowCommentsAtom);
  useEffect(() => {
    setEvalOpen(true);
    setShowComments(true);
  }, [setEvalOpen, setShowComments]);

  // Local engines available (include Maia/Lc0 even when unloaded from Analysis)
  const localEngines = useMemo(() => {
    return (engines ?? []).filter(
      (e): e is Extract<typeof e, { type: "local" }> => e.type === "local"
    );
  }, [engines]);

  // Persisted global coach defaults
  const [persistedCoachId, setPersistedCoachId] = useAtom(selectedCoachIdAtom);
  const [persistedAssistance, setPersistedAssistance] = useAtom(coachAssistanceLevelAtom);
  const [persistedElo, setPersistedElo] = useAtom(coachEloAtom);
  const [ttsEnabled, setTtsEnabled] = useAtom(coachTtsEnabledAtom);
  const [showAllBadges, setShowAllBadges] = useAtom(coachShowAllBadgesAtom);
  const [showBotBadges] = useAtom(coachShowBotBadgesAtom);
  const [showEngineArrows] = useAtom(coachShowEngineArrowsAtom);

  // Custom user packs
  const [userPacks, setUserPacks] = useAtom(coachUserPacksAtom);
  const [packWarnings, setPackWarnings] = useAtom(coachUserPackWarningsAtom);

  useEffect(() => {
    loadUserCoachPacks().then((res) => {
      setUserPacks(res.packs);
      setPackWarnings(res.warnings);
    });
  }, [setUserPacks, setPackWarnings]);

  const allCoaches = useMemo(() => mergeCoachPersonas(userPacks), [userPacks]);

  // Per-tab persistent session so switching tabs doesn't lose match state or reopen Setup
  const [tabSession, setTabSession] = useAtom(coachTabSessionFamily(tabId));

  const activeCoach = useMemo(
    () => getCoachById(tabSession?.coachId ?? persistedCoachId, userPacks),
    [tabSession?.coachId, persistedCoachId, userPacks]
  );
  const userColor: "white" | "black" = tabSession?.userColor ?? "white";
  const elo: number = tabSession?.elo ?? persistedElo;
  const assistanceLevel: AssistanceLevel = tabSession?.assistanceLevel ?? persistedAssistance;

  // Analyst always uses best available Stockfish (never Maia / Lc0 / Rodent)
  const analystEngine = useMemo(() => {
    const stockfish = localEngines.find((e) =>
      e.name.toLowerCase().includes("stockfish")
    );
    if (stockfish) return stockfish;
    const nonHuman = localEngines.find((e) => {
      const lower = e.name.toLowerCase();
      return !isMaiaEngine(e) && !lower.includes("lc0") && !lower.includes("rodent");
    });
    return nonHuman ?? localEngines[0] ?? null;
  }, [localEngines]);
  const analystEnginePath = analystEngine?.path ?? "";

  const layoutMode = useMobileLayout();
  const [engineHealthMap, setEngineHealthMap] = useAtom(engineHealthAtom);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [forceOpenNotice, setForceOpenNotice] = useState(false);

  useEffect(() => {
    if (!analystEngine) return;
    if (engineHealthMap[analystEngine.id]) return;
    let cancelled = false;
    verifyEngineHealth(analystEngine).then((status) => {
      if (cancelled) return;
      setEngineHealthMap((prev) => ({ ...prev, [analystEngine.id]: status }));
    });
    return () => {
      cancelled = true;
    };
  }, [analystEngine, engineHealthMap, setEngineHealthMap]);

  const analystHealth = analystEngine ? engineHealthMap[analystEngine.id] : undefined;
  const noticeReason: EngineNoticeReason | null = !analystEngine
    ? "no-engine"
    : analystHealth && !analystHealth.ok
      ? "engine-error"
      : null;

  const opponentEngine = useMemo(
    () =>
      resolvePreferredOpponentEngine(
        localEngines,
        activeCoach,
        elo,
        tabSession?.opponentEngineId
      ),
    [localEngines, activeCoach, elo, tabSession?.opponentEngineId]
  );

  const opponentEnginePath = opponentEngine?.path ?? "";
  const isMaiaOpponent = useMemo(() => isMaiaEngine(opponentEngine), [opponentEngine]);
  const isNativeUciLimit = useMemo(() => {
    const lower = opponentEngine?.name.toLowerCase() ?? "";
    return lower.includes("rodent");
  }, [opponentEngine?.name]);

  // Terminate dedicated coach UCI processes cleanly when the tab unmounts
  useEffect(() => {
    return () => {
      commands.killEngine("coach_opponent", tabId).catch(() => {});
      commands.killEngine("coach_analyst", tabId).catch(() => {});
    };
  }, [tabId]);

  // Setup & Summary modal states
  const [setupOpened, setSetupOpened] = useState<boolean>(
    () => !(tabSession?.configured) && root.children.length === 0
  );
  const [summaryOpened, setSummaryOpened] = useState<boolean>(false);

  // Commentary, Mood, Hints, Opening, Review Map
  const [coachMessage, setCoachMessage] = useState<string>("");
  const [coachMood, setCoachMood] = useState<Mood>("happy");
  const [hintLevel, setHintLevel] = useState<number>(0);
  const [openingName, setOpeningName] = useState<string>("");
  const [isEvaluatingMove, setIsEvaluatingMove] = useState<boolean>(false);

  // Blunder Guard State (Friendly / Assisted)
  const [pendingBlunder, setPendingBlunder] = useState<{
    path: number[];
    uci: string;
    san: string;
    explanation: ExplanationResult;
  } | null>(null);

  const [gameOverResult, setGameOverResult] = useState<{
    title: string;
    remarks: string;
  } | null>(null);

  // Review map keyed by `${halfMoves}:${uci}` — stats derive strictly from TreeStore mainline
  const reviewMapRef = useRef<Map<string, MoveReviewEntry>>(new Map());
  const [reviewVersion, setReviewVersion] = useState<number>(0);
  const lastEvaluatedMoveKeyRef = useRef<string | null>(null);

  // Current board chessops position
  const pos = useMemo(() => {
    try {
      const setup = parseFen(currentNode.fen).unwrap();
      return Chess.fromSetup(setup).unwrap();
    } catch {
      return Chess.default();
    }
  }, [currentNode.fen]);

  // Mainline info & history-viewing detection
  const mainline = useMemo(() => getMainlineInfo(root), [root]);
  const isViewingHistory = position.length < mainline.endPath.length;

  const endPos = useMemo(() => {
    try {
      const setup = parseFen(mainline.endNode.fen).unwrap();
      return Chess.fromSetup(setup).unwrap();
    } catch {
      return Chess.default();
    }
  }, [mainline.endNode.fen]);

  const currentTurn = endPos.turn;
  const isUserTurn = currentTurn === userColor;
  const isBotTurn =
    !isUserTurn &&
    !isViewingHistory &&
    !pendingBlunder &&
    !isEvaluatingMove &&
    !gameOverResult &&
    !!tabSession?.configured;

  // Derived stats (recomputed cleanly on every move or rollback)
  const derivedStats = useMemo(
    () => deriveCoachStatsFromMainline(root, reviewMapRef.current, userColor),
    [root, userColor, reviewVersion]
  );

  // Evaluation chart series derived from mainline nodes
  const evalSeries: EvalChartPoint[] = useMemo(() => {
    return mainline.nodes
      .filter((n) => !!n.node.score)
      .map((n) => {
        const val = n.node.score!.value;
        const cp =
          val.type === "mate"
            ? val.value > 0
              ? 10
              : -10
            : Math.max(-10, Math.min(10, val.value / 100));
        return {
          move: `${Math.ceil(n.node.halfMoves / 2)}.${n.node.san ?? ""}`,
          eval: +cp.toFixed(2),
          path: n.path,
        };
      });
  }, [mainline.nodes, reviewVersion]);

  // Keep badges in sync when `showAllBadges` or `showBotBadges` changes without creating a render loop
  const mainlineNodesRef = useRef(mainline.nodes);
  mainlineNodesRef.current = mainline.nodes;

  useEffect(() => {
    for (const item of mainlineNodesRef.current) {
      if (!item.node.move) continue;
      if (item.color !== userColor && !showBotBadges) {
        if (item.node.annotations.length > 0) {
          setAnnotationAtPath(item.path, null);
        }
        continue;
      }
      const key = buildMoveReviewKey(item.node.halfMoves, makeUci(item.node.move));
      const entry = reviewMapRef.current.get(key);
      if (entry) {
        const badge = classificationToAnnotation(entry.classification, showAllBadges);
        const alreadyHasExact =
          badge === null
            ? item.node.annotations.length === 0
            : item.node.annotations.includes(badge);
        if (!alreadyHasExact) {
          setAnnotationAtPath(item.path, badge);
        }
      }
    }
  }, [showAllBadges, showBotBadges, userColor, setAnnotationAtPath, reviewVersion]);

  // Continuous live think-ahead analysis on the currently displayed position
  const positionRef = useRef<number[]>(position);
  positionRef.current = position;

  const { analysis, isAnalyzing, evaluateFenQuick, getCachedAnalysis } = useCoachAnalyst({
    tabId,
    enginePath: analystEnginePath,
    currentFen: currentNode.fen,
    positionId: `${currentNode.fen}_${currentNode.halfMoves}`,
    enabled:
      !!analystEnginePath &&
      !gameOverResult &&
      !isBotTurn &&
      !isEvaluatingMove &&
      !!tabSession?.configured,
    onScoreUpdate: (_posId, score) => {
      setScoreAtPath(positionRef.current, score);
    },
  });

  // Sync TTS enabled state & cleanup on unmount
  useEffect(() => {
    coachTTS.setEnabled(ttsEnabled);
    return () => {
      coachTTS.stop();
    };
  }, [ttsEnabled]);

  const speakMessage = useCallback(
    (msg: string, event?: keyof NonNullable<CoachPersona["customAudio"]>) => {
      setCoachMessage(msg);
      if (ttsEnabled) {
        const customClips = event ? activeCoach.customAudio?.[event] : undefined;
        coachTTS.speak(msg, "it", activeCoach.tts?.rate ?? 1.0, customClips);
      }
    },
    [ttsEnabled, activeCoach]
  );

  // Detect opening name along mainline (keyed on move count & viewed depth, not annotation/score ticks)
  useEffect(() => {
    if (mainline.uciMoves.length === 0) {
      setOpeningName("");
      return;
    }
    const snap = store.getState();
    getOpening(snap.root, snap.position)
      .then((name) => {
        if (name) setOpeningName(name);
      })
      .catch(() => {});
  }, [store, mainline.uciMoves.length, position.length]);

  // Helper to evaluate a newly played move (user or bot) asynchronously and populate EvalBar + Badge
  const evaluatePlayedMove = useCallback(
    async (params: {
      fenBefore: string;
      fenAfter: string;
      playedUci: string;
      playedSan: string;
      playedPath: number[];
      halfMoves: number;
      moverColor: "white" | "black";
      isUserMove: boolean;
      historyBeforeUci: string[];
    }) => {
      const {
        fenBefore,
        fenAfter,
        playedUci,
        playedSan,
        playedPath,
        halfMoves,
        moverColor,
        isUserMove,
        historyBeforeUci,
      } = params;

      if (isUserMove) {
        setIsEvaluatingMove(true);
      }

      try {
        // 1. Check book move (either coach repertoire or ECO DB)
        const bookMatch = getBookMoveDetailed(
          historyBeforeUci,
          activeCoach.openings,
          moverColor
        );
        let isBook = bookMatch?.uci === playedUci;
        if (!isBook && halfMoves <= 12) {
          try {
            const ecoRes = await commands.getOpeningFromFen(fenAfter);
            if (ecoRes.status === "ok" && ecoRes.data) {
              isBook = true;
            }
          } catch {
            // ignore
          }
        }

        // 2. Check forced move (only 1 legal move in fenBefore)
        let isForced = false;
        try {
          const posBefore = Chess.fromSetup(parseFen(fenBefore).unwrap()).unwrap();
          let legalCount = 0;
          for (const [, dests] of posBefore.allDests()) {
            legalCount += dests.size();
            if (legalCount > 1) break;
          }
          isForced = legalCount === 1;
        } catch {
          // ignore
        }

        // 3. Get evaluation before the move (from cache or quick query)
        let beforeSnap = getCachedAnalysis(fenBefore);
        if (!beforeSnap && analystEnginePath) {
          beforeSnap = await evaluateFenQuick(fenBefore, { movetimeMs: 180, multiPv: 2 });
        }

        // 4. Evaluate resulting fenAfter (checkmate/stalemate or engine search)
        const posAfter = Chess.fromSetup(parseFen(fenAfter).unwrap()).unwrap();
        let afterScore: Score | undefined;
        let refutationPvUci: string[] | undefined;

        if (posAfter.isCheckmate()) {
          // Mover just delivered mate -> mate in 0 (White +1000 if white won, else -1000)
          afterScore = {
            value: { type: "mate", value: moverColor === "white" ? 1 : -1 },
            wdl: null,
          };
        } else if (posAfter.isStalemate() || posAfter.isInsufficientMaterial()) {
          afterScore = { value: { type: "cp", value: 0 }, wdl: null };
        } else if (analystEnginePath) {
          const afterSnap = await evaluateFenQuick(fenAfter, {
            movetimeMs: isUserMove ? 260 : 180,
            multiPv: 2,
          });
          if (afterSnap?.score) {
            afterScore = afterSnap.score;
            refutationPvUci = afterSnap.bestLines[0]?.uciMoves;
          }
        }

        if (afterScore) {
          setScoreAtPath(playedPath, afterScore);
        }

        // 5. Compute WinProb & Classification
        const beforeVal = beforeSnap?.score?.value;
        const winProbBefore = scoreToMoverWinProb(
          beforeVal
            ? {
                cp: beforeVal.type === "cp" ? beforeVal.value : undefined,
                mate: beforeVal.type === "mate" ? beforeVal.value : undefined,
              }
            : { cp: 0 },
          moverColor,
          "white"
        );

        const afterVal = afterScore?.value;
        const winProbAfter = afterVal
          ? scoreToMoverWinProb(
              {
                cp: afterVal.type === "cp" ? afterVal.value : undefined,
                mate: afterVal.type === "mate" ? afterVal.value : undefined,
              },
              moverColor,
              "white"
            )
          : winProbBefore;

        const secondVal = beforeSnap?.bestLines?.[1]?.score?.value;
        const secondBestWinProb = secondVal
          ? scoreToMoverWinProb(
              {
                cp: secondVal.type === "cp" ? secondVal.value : undefined,
                mate: secondVal.type === "mate" ? secondVal.value : undefined,
              },
              moverColor,
              "white"
            )
          : undefined;

        const isSacrifice = detectMaterialSacrifice(fenBefore, playedUci);
        const classificationResult = classifyMove({
          winProbBefore,
          winProbAfter,
          isBook,
          isForced,
          isSacrifice,
          bestWinProb: winProbBefore,
          secondBestWinProb,
          playedUci,
          bestUci: beforeSnap?.topMoveUci,
        });

        // 6. Write live symbol badge onto TreeNode (`AnnotationHint` + `MoveCell`)
        if (isUserMove || showBotBadges) {
          const badge = classificationToAnnotation(
            classificationResult.classification,
            showAllBadges
          );
          setAnnotationAtPath(playedPath, badge);
        }

        // 7. Build explanation and store review entry
        const expl = explain({
          fenBefore,
          fenAfter,
          playedUci,
          bestUci: beforeSnap?.topMoveUci,
          refutationPvUci,
          classification: classificationResult.classification,
          winProbBefore,
          winProbAfter,
          evalAfter: afterVal
            ? {
                cp: afterVal.type === "cp" ? afterVal.value : undefined,
                mate: afterVal.type === "mate" ? afterVal.value : undefined,
              }
            : undefined,
        });

        const key = buildMoveReviewKey(halfMoves, playedUci);
        const entry: MoveReviewEntry = {
          moveKey: key,
          halfMoves,
          color: moverColor,
          uci: playedUci,
          san: playedSan,
          classification: classificationResult.classification,
          winProbBefore,
          winProbAfter,
          loss: classificationResult.loss,
          accuracy: classificationResult.accuracy,
          bestUci: beforeSnap?.topMoveUci,
          bestSan: expl.bestSan,
          refutationPvSan: expl.refutationPvSan,
          refutationArrow: expl.refutationArrow,
          bestArrow: expl.bestArrow,
          explanation: expl,
        };
        reviewMapRef.current.set(key, entry);
        lastEvaluatedMoveKeyRef.current = key;
        setReviewVersion((v) => v + 1);

        // 8. User Feedback & Blunder Guard (Friendly / Assisted)
        if (isUserMove) {
          if (
            (assistanceLevel === "friendly" || assistanceLevel === "assisted") &&
            classificationResult.classification === "blunder"
          ) {
            setPendingBlunder({
              path: playedPath,
              uci: playedUci,
              san: playedSan,
              explanation: expl,
            });
            const warningText = `Attenzione su ${playedSan}: ${expl.message.it} Vuoi ritirare e riprovare?`;
            speakMessage(warningText, "move_blunder");
            setCoachMood("worried");
            return;
          }

          if (assistanceLevel !== "challenge") {
            const posAfterMove = Chess.fromSetup(parseFen(fenAfter).unwrap()).unwrap();
            const movedPiece = Chess.fromSetup(parseFen(fenBefore).unwrap())
              .unwrap()
              .board.get(parseUci(playedUci) && "from" in parseUci(playedUci)! ? (parseUci(playedUci) as { from: number }).from : 0);

            let eventName: Parameters<typeof defaultCommentaryEngine.generate>[1]["event"] =
              "move_good";

            if (
              classificationResult.classification === "brilliant" &&
              movedPiece?.role === "rook"
            ) {
              eventName = "sacrifice_rook";
            } else {
              switch (classificationResult.classification) {
                case "brilliant":
                  eventName = "move_brilliant";
                  break;
                case "great":
                  eventName = "move_great";
                  break;
                case "best":
                case "forced":
                  eventName = "move_best";
                  break;
                case "book":
                  eventName = "move_book";
                  break;
                case "inaccuracy":
                  eventName = "move_inaccuracy";
                  break;
                case "mistake":
                  eventName = "move_mistake";
                  break;
                case "blunder":
                  eventName = "move_blunder";
                  break;
                case "miss":
                  eventName = "move_miss";
                  break;
                default:
                  eventName = "move_good";
              }
            }

            const commentary = defaultCommentaryEngine.generate(activeCoach, {
              event: eventName,
              lang: "it",
              placeholders: {
                move: playedSan,
                best: expl.bestSan ?? beforeSnap?.topMoveUci,
                loss: Math.round(classificationResult.loss),
                square: expl.involvedSquares?.[0] ?? "",
              },
            });

            // Append concrete chess reason for inaccuracies/mistakes/blunders/miss
            const needsConcreteDetail =
              !posAfterMove.isCheckmate() &&
              (classificationResult.classification === "inaccuracy" ||
                classificationResult.classification === "mistake" ||
                classificationResult.classification === "blunder" ||
                classificationResult.classification === "miss");

            const combinedMsg = needsConcreteDetail
              ? `${commentary.text} (${expl.message.it})`
              : commentary.text;

            speakMessage(combinedMsg, eventName);
            setCoachMood(commentary.mood);
          }
        }
      } finally {
        if (isUserMove) {
          setIsEvaluatingMove(false);
        }
      }
    },
    [
      activeCoach,
      analystEnginePath,
      assistanceLevel,
      evaluateFenQuick,
      getCachedAnalysis,
      setAnnotationAtPath,
      setScoreAtPath,
      showAllBadges,
      showBotBadges,
      speakMessage,
    ]
  );

  // Opponent hook for bot replies
  const botColor = userColor === "white" ? "black" : "white";
  useCoachOpponent({
    tabId,
    enginePath: opponentEnginePath,
    coach: activeCoach,
    elo,
    currentFen: mainline.endNode.fen,
    moveHistoryUci: mainline.uciMoves,
    isBotTurn,
    isGameOver: !!gameOverResult,
    botColor,
    useNativeUciLimit: isNativeUciLimit,
    engineSettings: opponentEngine?.settings ?? null,
    goModeOverride: isMaiaOpponent ? opponentEngine?.go ?? MAIA_DEFAULT_GO_MODE : null,
    onBotMove: (uci) => {
      const parsed = parseUci(uci);
      if (!parsed) return;

      const preState = store.getState();
      const preMainline = getMainlineInfo(preState.root);
      const fenBefore = preMainline.endNode.fen;
      const historyBefore = preMainline.uciMoves;
      let san = uci;
      try {
        const p = Chess.fromSetup(parseFen(fenBefore).unwrap()).unwrap();
        if (p.isLegal(parsed)) {
          san = makeSan(p, parsed);
        }
      } catch {
        // fallback to uci
      }

      storeMakeMove({ payload: parsed });
      setHintLevel(0);
      clearShapes();
      setCoachMood((prev) => (prev === "thinking" ? "neutral" : prev));

      const postState = store.getState();
      const postMainline = getMainlineInfo(postState.root);

      evaluatePlayedMove({
        fenBefore,
        fenAfter: postMainline.endNode.fen,
        playedUci: uci,
        playedSan: san,
        playedPath: postMainline.endPath,
        halfMoves: postMainline.endNode.halfMoves,
        moverColor: botColor,
        isUserMove: false,
        historyBeforeUci: historyBefore,
      });
    },
  });

  // Check for game over at the mainline end
  useEffect(() => {
    if (gameOverResult || !tabSession?.configured) return;

    if (endPos.isCheckmate()) {
      const winner = currentTurn === "white" ? "Nero" : "Bianco";
      const userWon =
        (winner === "Bianco" && userColor === "white") ||
        (winner === "Nero" && userColor === "black");
      const title = userWon ? "Vittoria per Scacco Matto!" : "Sconfitta per Scacco Matto";
      const outcomeEvent = userWon ? "game_win" : "game_loss";
      const commentary = defaultCommentaryEngine.generate(activeCoach, {
        event: outcomeEvent,
        lang: "it",
      });

      setResult(winner === "Bianco" ? "1-0" : "0-1");
      setGameOverResult({ title, remarks: commentary.text });
      speakMessage(commentary.text, outcomeEvent);
      setCoachMood(commentary.mood);
      setSummaryOpened(true);
    } else if (endPos.isStalemate() || endPos.isInsufficientMaterial()) {
      const title = "Partita Patta";
      const commentary = defaultCommentaryEngine.generate(activeCoach, {
        event: "game_draw",
        lang: "it",
      });
      setResult("1/2-1/2");
      setGameOverResult({ title, remarks: commentary.text });
      speakMessage(commentary.text, "game_draw");
      setCoachMood(commentary.mood);
      setSummaryOpened(true);
    }
  }, [
    endPos,
    currentTurn,
    userColor,
    gameOverResult,
    tabSession?.configured,
    activeCoach,
    setResult,
    speakMessage,
  ]);

  // Start new game handler (resets tree cleanly & stores tab session)
  const handleStartGame = (config: CoachGameConfig) => {
    const resolvedColor = config.color === "black" ? "black" : "white";

    setPersistedCoachId(config.coach.id);
    setPersistedElo(config.elo);
    setPersistedAssistance(config.assistanceLevel);

    setTabSession({
      configured: true,
      coachId: config.coach.id,
      userColor: resolvedColor,
      elo: config.elo,
      assistanceLevel: config.assistanceLevel,
      opponentEngineId: config.opponentEngineId,
    });

    // Reset tree & review history cleanly
    resetTree();
    reviewMapRef.current.clear();
    lastEvaluatedMoveKeyRef.current = null;
    setReviewVersion((v) => v + 1);
    setGameOverResult(null);
    setPendingBlunder(null);
    setHintLevel(0);
    setOpeningName("");
    setEvalOpen(true);
    setShowComments(true);

    setHeaders({
      id: 0,
      fen: root.fen,
      event: `Allenamento vs ${config.coach.displayName}`,
      site: "En Croissant (Coach Mode)",
      date: new Date().toISOString().slice(0, 10).replace(/-/g, "."),
      white: resolvedColor === "white" ? "Tu" : config.coach.displayName,
      black: resolvedColor === "black" ? "Tu" : config.coach.displayName,
      white_elo: resolvedColor === "black" ? config.elo : undefined,
      black_elo: resolvedColor === "white" ? config.elo : undefined,
      result: "*",
      orientation: resolvedColor,
    });

    const greeting = defaultCommentaryEngine.generate(config.coach, {
      event: "game_start",
      lang: "it",
      placeholders: { coach: config.coach.displayName },
    });
    setCoachMessage(greeting.text);
    setCoachMood(greeting.mood);
    if (ttsEnabled) {
      coachTTS.speak(greeting.text, "it", config.coach.tts?.rate ?? 1.0);
    }
  };

  // Human move callback (triggered by <Board /> AFTER `storeMakeMove` already added the new node!)
  const handleHumanMove = useCallback(
    (uci: string) => {
      setHintLevel(0);
      clearShapes();

      const state = store.getState();
      const playedPath = state.position;
      const playedNode = getNodeAtPath(state.root, playedPath);
      const parentPath = playedPath.slice(0, -1);
      const parentNode = getNodeAtPath(state.root, parentPath);

      const fenBefore = parentNode?.fen ?? state.root.fen;
      const fenAfter = playedNode?.fen ?? state.root.fen;
      const san = playedNode?.san ?? uci;
      const halfMoves = playedNode?.halfMoves ?? 1;

      const historyBeforeUci: string[] = [];
      let walk = state.root;
      for (const idx of parentPath) {
        const next = walk.children[idx];
        if (!next) break;
        if (next.move) historyBeforeUci.push(makeUci(next.move));
        walk = next;
      }

      evaluatePlayedMove({
        fenBefore,
        fenAfter,
        playedUci: uci,
        playedSan: san,
        playedPath,
        halfMoves,
        moverColor: userColor,
        isUserMove: true,
        historyBeforeUci,
      });
    },
    [store, clearShapes, evaluatePlayedMove, userColor]
  );

  // Request progressive hint (Level 1 -> Level 2 -> Level 3)
  const handleRequestHint = () => {
    if (!analysis?.topMoveUci) return;
    const nextLevel = Math.min(3, (hintLevel + 1) as 1 | 2 | 3);
    setHintLevel(nextLevel);

    const hint = generateHint({
      fen: currentNode.fen,
      bestUci: analysis.topMoveUci,
      level: nextLevel as 1 | 2 | 3,
    });

    replaceShapes(hint.shapes);
    speakMessage(hint.text.it, "hint_used");
    setCoachMood("thinking");
  };

  // Determine the currently inspected move review entry (either viewed node or last played user move)
  const activeReviewEntry = useMemo(() => {
    if (currentNode.move) {
      const k = buildMoveReviewKey(currentNode.halfMoves, makeUci(currentNode.move));
      const direct = reviewMapRef.current.get(k);
      if (direct) return direct;
    }
    if (lastEvaluatedMoveKeyRef.current) {
      return reviewMapRef.current.get(lastEvaluatedMoveKeyRef.current);
    }
    return undefined;
  }, [currentNode, reviewVersion]);

  const canShowWhy = !!(
    activeReviewEntry &&
    (activeReviewEntry.classification === "inaccuracy" ||
      activeReviewEntry.classification === "mistake" ||
      activeReviewEntry.classification === "blunder" ||
      activeReviewEntry.classification === "miss") &&
    (activeReviewEntry.bestArrow || activeReviewEntry.refutationArrow)
  );

  // "Mostra perché": renders green arrow for best move + red arrow for opponent punishment
  const handleShowWhy = () => {
    if (!activeReviewEntry) return;
    const shapes: Array<{ orig: any; dest?: any; brush: string }> = [];
    if (activeReviewEntry.bestArrow) {
      shapes.push({
        orig: activeReviewEntry.bestArrow.orig,
        dest: activeReviewEntry.bestArrow.dest,
        brush: "green",
      });
    }
    if (activeReviewEntry.refutationArrow) {
      shapes.push({
        orig: activeReviewEntry.refutationArrow.orig,
        dest: activeReviewEntry.refutationArrow.dest,
        brush: "red",
      });
    }
    if (shapes.length > 0) {
      replaceShapes(shapes);
    }
    if (activeReviewEntry.explanation) {
      speakMessage(activeReviewEntry.explanation.message.it);
      setCoachMood("thinking");
    }
  };

  // "Cosa minaccia?": checks opponent's best threat by swapping side to move
  const handleShowThreat = async () => {
    if (!analystEnginePath || pos.isCheck()) return;
    const swappedFen = swapMove(currentNode.fen);
    const threatSnap = await evaluateFenQuick(swappedFen, {
      movetimeMs: 250,
      multiPv: 1,
    });
    const threatUci = threatSnap?.topMoveUci;
    const m = threatUci ? parseUci(threatUci) : null;
    if (m && "from" in m && "to" in m) {
      const orig = makeSquare(m.from);
      const dest = makeSquare(m.to);
      replaceShapes([{ orig, dest, brush: "red" }]);
      const threatSan = threatSnap?.topMoveSan ?? threatUci;
      speakMessage(
        `Attenzione! Se toccasse all'avversario ora, minaccerebbe ${threatSan} (${orig} → ${dest}).`,
        "bot_threat"
      );
      setCoachMood("worried");
    }
  };

  // Unified Rollback / Takeback handler
  const handleRollbackToPath = useCallback(
    (targetPath: number[]) => {
      setHintLevel(0);
      clearShapes();
      setPendingBlunder(null);
      setGameOverResult(null);
      commands.stopEngine("coach_opponent", tabId).catch(() => {});
      commands.stopEngine("coach_analyst", tabId).catch(() => {});

      truncateAfterPath(targetPath);

      const tbackCommentary = defaultCommentaryEngine.generate(activeCoach, {
        event: "takeback_used",
        lang: "it",
      });
      speakMessage(tbackCommentary.text, "takeback_used");
      setCoachMood("neutral");
    },
    [tabId, clearShapes, truncateAfterPath, activeCoach, speakMessage]
  );

  const handleTakeback = () => {
    const targetPath = computeTakebackTargetPath(root, position, isUserTurn);
    handleRollbackToPath(targetPath);
  };

  const handleRollbackToViewed = () => {
    // If the inspected node was the user's own move, rewind 1 ply before it so user can replay that move;
    // otherwise (bot's move), truncate right after it so it's immediately the user's turn!
    const viewedColor: "white" | "black" =
      currentNode.halfMoves % 2 === 1 ? "white" : "black";
    const targetPath =
      viewedColor === userColor && position.length > 0
        ? position.slice(0, -1)
        : position;
    handleRollbackToPath(targetPath);
  };

  const handleRetryMoment = (moment: KeyMoment) => {
    if (moment.retryBeforePath) {
      handleRollbackToPath(moment.retryBeforePath);
    } else {
      const targetIdx = Math.max(0, (moment.moveNumber - 1) * 2 + (moment.color === "black" ? 1 : 0));
      handleRollbackToPath(mainline.endPath.slice(0, targetIdx));
    }
  };

  const handleResign = () => {
    const title = "Partita Abbandonata";
    const commentary = defaultCommentaryEngine.generate(activeCoach, {
      event: "game_loss",
      lang: "it",
    });
    setResult(userColor === "white" ? "0-1" : "1-0");
    setGameOverResult({ title, remarks: commentary.text });
    speakMessage(commentary.text, "game_loss");
    setCoachMood("proud");
    setSummaryOpened(true);
  };

  const handleAnalyzeGame = async () => {
    try {
      const pgn = getPGN(root, {
        headers,
        glyphs: true,
        comments: true,
        variations: true,
        extraMarkups: true,
      });
      await openAnalysisTab({
        tab: {
          name: `Analisi vs ${activeCoach.displayName}`,
          type: "analysis",
        },
        setTabs,
        setActiveTab,
        pgn,
        headers,
      });
    } catch (err) {
      console.error("Failed to open analysis tab:", err);
    }
  };

  // Board movability: disabled while browsing history, during Blunder Guard, or during bot turn
  const boardMovable =
    tabSession?.configured &&
    !isViewingHistory &&
    !pendingBlunder &&
    !isEvaluatingMove &&
    !gameOverResult &&
    isUserTurn
      ? userColor
      : "none";

  const isMobileCoach = layoutMode !== "desktop";
  const [mobileTab, setMobileTab] = useState<string>("coach");

  const blunderAlertNode = pendingBlunder && (
    <Alert
      icon={<IconAlertTriangle size={18} />}
      title={`Avviso di ${activeCoach.displayName} (Blunder Guard)`}
      color="red"
      variant="filled"
      p="xs"
    >
      <Text size="sm" mb="xs">
        {pendingBlunder.explanation.message.it}
      </Text>
      <Group gap="xs" grow={isMobileCoach}>
        <Button
          size="xs"
          h={isMobileCoach ? 36 : undefined}
          variant="white"
          color="red"
          leftSection={<IconArrowBack size={14} />}
          onClick={() => {
            const beforePath = pendingBlunder.path.slice(0, -1);
            handleRollbackToPath(beforePath);
          }}
        >
          Rigioca la Mossa
        </Button>
        <Button
          size="xs"
          h={isMobileCoach ? 36 : undefined}
          variant="outline"
          color="white"
          leftSection={<IconCheck size={14} />}
          onClick={() => {
            setPendingBlunder(null);
            speakMessage("Va bene, vediamo dove ci porta questa linea!");
            setCoachMood("surprised");
          }}
        >
          Conferma e Gioca
        </Button>
      </Group>
    </Alert>
  );

  const coachPanelNode = (
    <CoachPanel
      coach={activeCoach}
      currentMessage={coachMessage}
      mood={coachMood}
      isThinking={isBotTurn || isEvaluatingMove || isAnalyzing}
      openingName={openingName}
      lastClassification={activeReviewEntry?.classification ?? null}
      canShowWhy={canShowWhy}
      canShowThreat={isUserTurn && !isViewingHistory && !!analystEnginePath && !pos.isCheck()}
      isViewingHistory={isViewingHistory}
      viewedMoveNumber={Math.ceil(currentNode.halfMoves / 2)}
      hintLevel={hintLevel}
      ttsEnabled={ttsEnabled}
      showAllBadges={showAllBadges}
      canTakeback={
        assistanceLevel !== "challenge" &&
        (mainline.uciMoves.length > 0 || isViewingHistory)
      }
      canHint={
        assistanceLevel !== "challenge" &&
        isUserTurn &&
        !isViewingHistory &&
        !!analysis?.topMoveUci
      }
      isGameOver={!!gameOverResult}
      onTakeback={handleTakeback}
      onRollbackToViewed={handleRollbackToViewed}
      onJumpToLatest={() => goToEnd()}
      onRequestHint={handleRequestHint}
      onShowWhy={handleShowWhy}
      onShowThreat={handleShowThreat}
      onResign={handleResign}
      onToggleTts={() => setTtsEnabled(!ttsEnabled)}
      onToggleShowAllBadges={() => setShowAllBadges(!showAllBadges)}
      engineWarningDismissed={!!noticeReason && noticeDismissed}
      onReopenEngineWarning={() => setForceOpenNotice(true)}
      embedded={isMobileCoach}
    />
  );

  return (
    <>
      <EngineNoticeOverlay
        reason={noticeReason}
        errorDetail={analystHealth?.error}
        layoutMode={layoutMode}
        forceOpen={forceOpenNotice}
        onForceOpenConsumed={() => setForceOpenNotice(false)}
        onDismissedChange={setNoticeDismissed}
      />
      {/* Left Tile: Chessboard + EvalBar + Annotation Badges (NO spoiler arrows) */}
      <Portal target="#left" style={{ height: "100%", position: "relative" }}>
        <Stack gap="xs" h="100%">
          {!isMobileCoach && blunderAlertNode}

          <Box flex={1} style={{ minHeight: 0 }}>
            <Board
              editingMode={false}
              boardRef={boardRef}
              movable={boardMovable}
              hideEngineArrows={!showEngineArrows}
              disableVariations
              onMove={handleHumanMove}
            />
          </Box>
        </Stack>
      </Portal>

      {isMobileCoach ? (
        <Portal target="#topRight" style={{ height: "100%" }}>
          <MobileBoardTabsShell
            value={mobileTab}
            onChange={setMobileTab}
            tabs={[
              {
                value: "coach",
                label: "Coach",
                icon: <IconSparkles size="1.2rem" />,
              },
              {
                value: "info",
                label: "Info",
                icon: <IconInfoCircle size="1.2rem" />,
              },
              {
                value: "moves",
                label: "Moves",
                icon: <IconListNumbers size="1.2rem" />,
              },
            ]}
          >
            <Tabs.Panel
              value="coach"
              flex={1}
              p="xs"
              style={{ minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden", gap: 6 }}
            >
              {blunderAlertNode}
              <Box style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
                {coachPanelNode}
              </Box>
            </Tabs.Panel>
            <Tabs.Panel
              value="info"
              flex={1}
              p="xs"
              style={{ minHeight: 0, overflowY: "auto" }}
            >
              <Stack gap="sm">
                <BoardControls
                  editingMode={false}
                  toggleEditingMode={() => {}}
                  dirty={false}
                  allowEditing={false}
                  disableVariations
                  layout="horizontal"
                />
                <Paper withBorder p="sm" radius="md">
                  <Stack gap="xs">
                    <Text fw={700} size="sm">
                      {activeCoach.displayName} (ELO {elo})
                    </Text>
                    <Text size="xs" c="dimmed">
                      {activeCoach.tagline}
                    </Text>
                    <Button
                      fullWidth
                      size="sm"
                      h={40}
                      leftSection={<IconRotateClockwise size={16} />}
                      onClick={() => setSetupOpened(true)}
                    >
                      Nuova Partita
                    </Button>
                  </Stack>
                </Paper>
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel
              value="moves"
              flex={1}
              p="xs"
              style={{ minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}
            >
              <Stack h="100%" gap="xs">
                <GameNotation topBar />
                <MoveControls readOnly />
              </Stack>
            </Tabs.Panel>
          </MobileBoardTabsShell>
        </Portal>
      ) : (
        <>
          {/* Top Right Tile: Coach Panel */}
          <Portal target="#topRight" style={{ height: "100%", overflow: "hidden" }}>
            {coachPanelNode}
          </Portal>

          {/* Bottom Right Tile: Interactive Move Notation + Navigation Controls */}
          <Portal target="#bottomRight" style={{ height: "100%", overflow: "hidden" }}>
            <Paper withBorder p="sm" h="100%" radius="md">
              <Stack gap="xs" h="100%">
                <Group justify="space-between" align="center">
                  <Text fw={700} size="sm">
                    Mosse & Storico
                  </Text>
                  <Button
                    variant="subtle"
                    size="xs"
                    leftSection={<IconRotateClockwise size={14} />}
                    onClick={() => setSetupOpened(true)}
                  >
                    Nuova Partita
                  </Button>
                </Group>
                <MoveControls readOnly />
                <Box flex={1} style={{ minHeight: 0 }}>
                  <GameNotation />
                </Box>
              </Stack>
            </Paper>
          </Portal>
        </>
      )}

      {/* Setup Modal */}
      <CoachSetupDialog
        opened={setupOpened}
        onClose={() => setSetupOpened(false)}
        coaches={allCoaches}
        initialCoach={activeCoach}
        initialElo={elo}
        initialAssistance={assistanceLevel}
        availableLocalEngines={localEngines.map((e) => ({
          id: e.id,
          name: e.name,
          elo: e.elo,
          settings: e.settings,
        }))}
        initialOpponentEngineId={tabSession?.opponentEngineId}
        packWarnings={packWarnings}
        onUserPackImported={(imported) => {
          setUserPacks((prev) => [
            ...prev.filter((p) => p.id !== imported.id),
            imported,
          ]);
        }}
        onStartGame={handleStartGame}
      />

      {/* Summary Modal at Game End */}
      <CoachSummary
        opened={summaryOpened}
        onClose={() => setSummaryOpened(false)}
        coach={activeCoach}
        resultTitle={gameOverResult?.title ?? "Partita Conclusa"}
        finalRemarks={gameOverResult?.remarks ?? "Ottima sessione di allenamento!"}
        mood={coachMood}
        userAccuracy={derivedStats.userAccuracy}
        coachAccuracy={derivedStats.coachAccuracy}
        classificationsCount={derivedStats.classificationsCount}
        keyMoments={derivedStats.keyMoments}
        evalSeries={evalSeries}
        onRetryMoment={handleRetryMoment}
        onAnalyzeGame={handleAnalyzeGame}
        onNewGame={() => setSetupOpened(true)}
      />
    </>
  );
};
