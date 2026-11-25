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
  Card,
  Group,
  Paper,
  Portal,
  ScrollArea,
  Stack,
  Text,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconArrowBack,
  IconCheck,
  IconRotateClockwise,
} from "@tabler/icons-react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useStore } from "zustand";
import { Chess, makeUci, parseUci } from "chessops";
import { makeSan } from "chessops/san";
import { makeFen, parseFen } from "chessops/fen";
import {
  activeTabAtom,
  enginesAtom,
  tabsAtom,
} from "@/state/atoms";
import {
  selectedCoachIdAtom,
  coachAssistanceLevelAtom,
  coachEloAtom,
  coachTtsEnabledAtom,
} from "../state/coach";
import { BUILTIN_COACHES, getCoachById } from "../personas/registry";
import type { AssistanceLevel, CoachPersona, Mood } from "../personas/types";
import { useCoachOpponent } from "../opponent/useCoachOpponent";
import { useCoachAnalyst } from "../analyst/useCoachAnalyst";
import { classifyMove, calculateGameAccuracy, type MoveClassification } from "../analyst/classifyMove";
import { explain, type ExplanationResult } from "../analyst/explain";
import { generateHint } from "../analyst/hints";
import { defaultCommentaryEngine } from "../commentary/engine";
import { coachTTS } from "../commentary/tts";
import { TreeStateContext } from "@/components/common/TreeStateContext";
import Board from "@/components/boards/Board";
import GameNotation from "@/components/common/GameNotation";
import { createTab } from "@/utils/tabs";
import { getPGN } from "@/utils/chess";
import { CoachPanel } from "./CoachPanel";
import { CoachSetupDialog, type CoachGameConfig } from "./CoachSetupDialog";
import { CoachSummary, type KeyMoment } from "./CoachSummary";

export interface BoardCoachProps {
  tabId: string;
}

export const BoardCoach: React.FC<BoardCoachProps> = ({ tabId }) => {
  const store = useContext(TreeStateContext)!;
  const root = useStore(store, (s) => s.root);
  const currentNode = useStore(store, (s) => s.currentNode());
  const storeMakeMove = useStore(store, (s) => s.makeMove);
  const deleteMove = useStore(store, (s) => s.deleteMove);
  const setShapes = useStore(store, (s) => s.setShapes);
  const clearShapes = useStore(store, (s) => s.clearShapes);
  const headers = useStore(store, (s) => s.headers);
  const setHeaders = useStore(store, (s) => s.setHeaders);
  const boardRef = useRef<HTMLDivElement | null>(null);

  const [tabs, setTabs] = useAtom(tabsAtom);
  const setActiveTab = useSetAtom(activeTabAtom);
  const engines = useAtomValue(enginesAtom);

  // Active engine path
  const enginePath = useMemo(() => {
    const local = engines?.find((e) => e.type === "local" && (e.loaded ?? true)) as { path: string } | undefined;
    return local?.path ?? "";
  }, [engines]);

  // Persisted Coach Preferences
  const [persistedCoachId, setPersistedCoachId] = useAtom(selectedCoachIdAtom);
  const [persistedAssistance, setPersistedAssistance] = useAtom(coachAssistanceLevelAtom);
  const [persistedElo, setPersistedElo] = useAtom(coachEloAtom);
  const [ttsEnabled, setTtsEnabled] = useAtom(coachTtsEnabledAtom);

  // Current Coach & Game Config
  const [activeCoach, setActiveCoach] = useState<CoachPersona>(() => getCoachById(persistedCoachId));
  const [userColor, setUserColor] = useState<"white" | "black">("white");
  const [elo, setElo] = useState<number>(persistedElo);
  const [assistanceLevel, setAssistanceLevel] = useState<AssistanceLevel>(persistedAssistance);

  // Setup Modal & Summary Modal States
  const [setupOpened, setSetupOpened] = useState<boolean>(true);
  const [summaryOpened, setSummaryOpened] = useState<boolean>(false);

  // Commentary & Mood State
  const [coachMessage, setCoachMessage] = useState<string>("");
  const [coachMood, setCoachMood] = useState<Mood>("happy");
  const [hintLevel, setHintLevel] = useState<number>(0);

  // Blunder Guard State
  const [pendingBlunder, setPendingBlunder] = useState<{
    uci: string;
    explanation: ExplanationResult;
  } | null>(null);

  // Match History & Stats for Summary
  const [userMoveAccuracies, setUserMoveAccuracies] = useState<number[]>([]);
  const [coachMoveAccuracies, setCoachMoveAccuracies] = useState<number[]>([]);
  const [classificationsCount, setClassificationsCount] = useState<Record<MoveClassification, number>>({
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    miss: 0,
    forced: 0,
  });
  const [keyMoments, setKeyMoments] = useState<KeyMoment[]>([]);
  const [gameOverResult, setGameOverResult] = useState<{ title: string; remarks: string } | null>(null);

  // Derive board position & turn
  const pos = useMemo(() => {
    try {
      const setup = parseFen(currentNode.fen).unwrap();
      return Chess.fromSetup(setup).unwrap();
    } catch {
      return Chess.default();
    }
  }, [currentNode.fen]);

  const currentTurn = pos.turn; // "white" | "black"
  const isUserTurn = currentTurn === userColor;
  const isBotTurn = !isUserTurn && !pendingBlunder && !gameOverResult;

  // Move history UCIs
  const moveHistoryUci = useMemo(() => {
    const list: string[] = [];
    let curr = root;
    while (curr.children.length > 0) {
      const next = curr.children[0];
      if (next?.move) {
        list.push(makeUci(next.move));
      }
      curr = next;
    }
    return list;
  }, [root]);

  // Analyst hook for evaluating position
  const { analysis, isAnalyzing } = useCoachAnalyst({
    tabId,
    enginePath,
    currentFen: currentNode.fen,
    positionId: `${currentNode.fen}_${currentNode.halfMoves}`,
    enabled: !!enginePath && !gameOverResult,
  });

  // Opponent hook for generating bot response
  const botColor = userColor === "white" ? "black" : "white";
  useCoachOpponent({
    tabId,
    enginePath,
    coach: activeCoach,
    elo,
    currentFen: currentNode.fen,
    moveHistoryUci,
    isBotTurn,
    isGameOver: !!gameOverResult,
    botColor,
    onBotMove: (uci) => {
      const parsed = parseUci(uci);
      if (parsed) {
        storeMakeMove({ payload: parsed });
        setHintLevel(0);
        clearShapes();
      }
    },
  });

  // Sync TTS enabled state
  useEffect(() => {
    coachTTS.setEnabled(ttsEnabled);
  }, [ttsEnabled]);

  // Update speech when coachMessage changes
  const speakMessage = useCallback((msg: string) => {
    setCoachMessage(msg);
    if (ttsEnabled) {
      coachTTS.speak(msg, "it");
    }
  }, [ttsEnabled]);

  // Check for game over (checkmate, stalemate)
  useEffect(() => {
    if (gameOverResult) return;

    if (pos.isCheckmate()) {
      const winner = currentTurn === "white" ? "Nero" : "Bianco";
      const userWon = (winner === "Bianco" && userColor === "white") || (winner === "Nero" && userColor === "black");
      const title = userWon ? "Vittoria per Scacco Matto!" : "Sconfitta per Scacco Matto";
      const remarks = userWon
        ? "Partita magistrale! Hai saputo punire ogni minima imprecisione."
        : "Un finale istruttivo. Non abbatterti: dagli scacchi matto si impara sempre più che dalle vittorie facili.";

      setGameOverResult({ title, remarks });
      speakMessage(remarks);
      setCoachMood(userWon ? "proud" : "happy");
      setSummaryOpened(true);
    } else if (pos.isStalemate() || pos.isInsufficientMaterial()) {
      const title = "Partita Patta";
      const remarks = "Un pareggio combattuto. Entrambi abbiamo mostrato grande tenacia sulla scacchiera.";
      setGameOverResult({ title, remarks });
      speakMessage(remarks);
      setCoachMood("neutral");
      setSummaryOpened(true);
    }
  }, [pos, currentTurn, userColor, gameOverResult, speakMessage]);

  // Start new game handler
  const handleStartGame = (config: CoachGameConfig) => {
    setActiveCoach(config.coach);
    setPersistedCoachId(config.coach.id);
    setUserColor(config.color as "white" | "black");
    setElo(config.elo);
    setPersistedElo(config.elo);
    setAssistanceLevel(config.assistanceLevel);
    setPersistedAssistance(config.assistanceLevel);

    // Reset game stats
    setUserMoveAccuracies([]);
    setCoachMoveAccuracies([]);
    setClassificationsCount({
      brilliant: 0,
      great: 0,
      best: 0,
      excellent: 0,
      good: 0,
      book: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
      miss: 0,
      forced: 0,
    });
    setKeyMoments([]);
    setGameOverResult(null);
    setPendingBlunder(null);
    setHintLevel(0);
    clearShapes();

    // Set board orientation
    setHeaders({
      ...headers,
      orientation: config.color === "black" ? "black" : "white",
    });

    // Initial greeting
    const greeting = defaultCommentaryEngine.generate(config.coach, {
      event: "game_start",
      lang: "it",
      placeholders: { coach: config.coach.displayName },
    });
    speakMessage(greeting.text);
    setCoachMood(greeting.mood);
  };

  // Human move callback
  const handleHumanMove = useCallback((uci: string) => {
    setHintLevel(0);
    clearShapes();

    // Evaluate move classification if analysis snapshot exists
    const winProbBefore = analysis?.eval?.cp !== undefined
      ? 50 + (analysis.eval.cp / 10)
      : 50.0;
    const winProbAfter = winProbBefore; // Approximate or refined on next tick

    const classificationResult = classifyMove({
      winProbBefore,
      winProbAfter,
    });

    const expl = explain({
      fenBefore: currentNode.fen,
      fenAfter: makeFen(pos.toSetup()),
      playedUci: uci,
      bestUci: analysis?.topMoveUci,
      classification: classificationResult.classification,
      winProbBefore,
      winProbAfter,
    });

    // Friendly mode Blunder Guard
    if (assistanceLevel === "friendly" && classificationResult.classification === "blunder") {
      setPendingBlunder({ uci, explanation: expl });
      const warningText = `Attenzione: ${expl.message.it} Vuoi confermarla o rigiocare la mossa?`;
      speakMessage(warningText);
      setCoachMood("worried");
      return;
    }

    // Normal move progression
    setUserMoveAccuracies((prev) => [...prev, classificationResult.accuracy]);
    setClassificationsCount((prev) => ({
      ...prev,
      [classificationResult.classification]: (prev[classificationResult.classification] ?? 0) + 1,
    }));

    if (
      classificationResult.classification === "blunder" ||
      classificationResult.classification === "brilliant" ||
      classificationResult.classification === "mistake"
    ) {
      setKeyMoments((prev) => [
        ...prev,
        {
          moveNumber: Math.floor(moveHistoryUci.length / 2) + 1,
          san: uci,
          color: userColor,
          classification: classificationResult.classification,
          explanation: expl,
        },
      ]);
    }

    // Generate commentary
    const commentary = defaultCommentaryEngine.generate(activeCoach, {
      event:
        classificationResult.classification === "best"
          ? "move_best"
          : classificationResult.classification === "blunder"
            ? "move_blunder"
            : classificationResult.classification === "mistake"
              ? "move_mistake"
              : "move_good",
      lang: "it",
      placeholders: { move: uci, best: analysis?.topMoveUci },
    });
    speakMessage(commentary.text);
    setCoachMood(commentary.mood);
  }, [
    analysis,
    assistanceLevel,
    currentNode.fen,
    pos,
    userColor,
    moveHistoryUci.length,
    activeCoach,
    clearShapes,
    speakMessage,
  ]);

  // Request progressive hint
  const handleRequestHint = () => {
    if (!analysis?.topMoveUci) return;
    const nextLevel = Math.min(3, (hintLevel + 1) as 1 | 2 | 3);
    setHintLevel(nextLevel);

    const hint = generateHint({
      fen: currentNode.fen,
      bestUci: analysis.topMoveUci,
      level: nextLevel as 1 | 2 | 3,
    });

    // Apply shapes native to Chessground via tree store
    setShapes(hint.shapes);

    speakMessage(hint.text.it);
    setCoachMood("thinking");
  };

  // Takeback handler
  const handleTakeback = () => {
    setHintLevel(0);
    clearShapes();
    setPendingBlunder(null);

    // If it's user's turn, rewind bot move then player move (2 plies)
    if (isUserTurn && moveHistoryUci.length >= 2) {
      deleteMove();
      deleteMove();
    } else if (moveHistoryUci.length >= 1) {
      deleteMove();
    }

    const tbackCommentary = defaultCommentaryEngine.generate(activeCoach, {
      event: "takeback_used",
      lang: "it",
    });
    speakMessage(tbackCommentary.text);
    setCoachMood("neutral");
  };

  // Resign handler
  const handleResign = () => {
    const title = "Partita Abbandonata";
    const remarks = "Riconoscere quando la posizione è compromessa è parte della maturità scacchistica. Analizziamo insieme gli errori commessi.";
    setGameOverResult({ title, remarks });
    speakMessage(remarks);
    setCoachMood("proud");
    setSummaryOpened(true);
  };

  // Open game in standard analysis tab
  const handleAnalyzeGame = async () => {
    try {
      const pgn = getPGN(root, {
        headers: null,
        glyphs: false,
        comments: false,
        variations: true,
        extraMarkups: false,
      });
      await createTab({
        tab: {
          name: `Analisi vs ${activeCoach.displayName}`,
          type: "analysis",
        },
        setTabs,
        setActiveTab,
        pgn,
      });
    } catch (err) {
      console.error("Failed to open analysis tab:", err);
    }
  };

  return (
    <>
      {/* Left Tile: Chessboard */}
      <Portal target="#left" style={{ height: "100%", position: "relative" }}>
        <Stack gap="xs" h="100%">
          {/* Missing engine warning if applicable */}
          {!enginePath && (
            <Alert color="yellow" title="Motore Scacchistico Non Rilevato">
              Aggiungi Stockfish nelle impostazioni "Motori" per attivare la forza di gioco e le valutazioni del coach.
            </Alert>
          )}

          {/* Friendly Mode Blunder Alert */}
          {pendingBlunder && (
            <Alert
              icon={<IconAlertTriangle size={18} />}
              title="Avviso del Coach (Protezione Blunder)"
              color="red"
              variant="filled"
            >
              <Text size="sm" mb="xs">
                {pendingBlunder.explanation.message.it}
              </Text>
              <Group gap="xs">
                <Button
                  size="xs"
                  variant="white"
                  color="red"
                  leftSection={<IconArrowBack size={14} />}
                  onClick={() => {
                    deleteMove();
                    setPendingBlunder(null);
                    speakMessage("Ottima decisione! Cerca una continuazione più solida.");
                    setCoachMood("neutral");
                  }}
                >
                  Rigioca la Mossa
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  color="white"
                  leftSection={<IconCheck size={14} />}
                  onClick={() => {
                    setPendingBlunder(null);
                    speakMessage("D'accordo, giochiamo comunque. Vediamo come procede la partita!");
                    setCoachMood("surprised");
                  }}
                >
                  Conferma e Gioca
                </Button>
              </Group>
            </Alert>
          )}

          <Box flex={1} style={{ minHeight: 0 }}>
            <Board
              editingMode={false}
              boardRef={boardRef}
              movable={isUserTurn && !pendingBlunder ? userColor : "none"}
              disableVariations
              onMove={handleHumanMove}
            />
          </Box>
        </Stack>
      </Portal>

      {/* Top Right Tile: Coach Interactive Panel */}
      <Portal target="#topRight" style={{ height: "100%", overflow: "hidden" }}>
        <CoachPanel
          coach={activeCoach}
          currentMessage={coachMessage}
          mood={coachMood}
          isThinking={isBotTurn || isAnalyzing}
          hintLevel={hintLevel}
          ttsEnabled={ttsEnabled}
          canTakeback={assistanceLevel !== "challenge" && moveHistoryUci.length > 0}
          canHint={assistanceLevel !== "challenge" && isUserTurn && !!analysis?.topMoveUci}
          isGameOver={!!gameOverResult}
          onTakeback={handleTakeback}
          onRequestHint={handleRequestHint}
          onResign={handleResign}
          onToggleTts={() => setTtsEnabled(!ttsEnabled)}
        />
      </Portal>

      {/* Bottom Right Tile: Move Notation & Accuracies */}
      <Portal target="#bottomRight" style={{ height: "100%", overflow: "hidden" }}>
        <Paper withBorder p="sm" h="100%" radius="md">
          <Stack gap="xs" h="100%">
            <Group justify="space-between" align="center">
              <Text fw={700} size="sm">
                Mosse della Partita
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
            <Box flex={1} style={{ minHeight: 0 }}>
              <GameNotation />
            </Box>
          </Stack>
        </Paper>
      </Portal>

      {/* Setup Modal */}
      <CoachSetupDialog
        opened={setupOpened}
        onClose={() => setSetupOpened(false)}
        coaches={BUILTIN_COACHES}
        initialCoach={activeCoach}
        initialElo={elo}
        initialAssistance={assistanceLevel}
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
        userAccuracy={calculateGameAccuracy(userMoveAccuracies)}
        coachAccuracy={calculateGameAccuracy(coachMoveAccuracies)}
        classificationsCount={classificationsCount}
        keyMoments={keyMoments}
        onAnalyzeGame={handleAnalyzeGame}
        onNewGame={() => setSetupOpened(true)}
      />
    </>
  );
};
