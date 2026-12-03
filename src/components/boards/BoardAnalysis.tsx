import { Group, Paper, Portal, Stack, Tabs } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { notifications } from "@mantine/notifications";
import { commands } from "@/bindings";
import {
  IconChartBar,
  IconCpu,
  IconFileText,
  IconInfoCircle,
  IconListNumbers,
  IconTargetArrow,
} from "@tabler/icons-react";
import { LandscapeNavDrawer } from "@/components/Sidebar";
import { useLoaderData } from "@tanstack/react-router";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import type { Piece } from "chessops";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import {
  activeTabAtom,
  allEnabledAtom,
  autoSaveAtom,
  currentAnalysisTabAtom,
  currentBoardEditingAtom,
  currentPracticeTabAtom,
  currentReportModalOpenAtom,
  currentTabAtom,
  currentTabSelectedAtom,
  enableAllAtom,
  isCompactLayoutAtom,
  practiceStateAtom,
  tabsAtom,
} from "@/state/atoms";
import { keyMapAtom } from "@/state/keybinds";
import { defaultPGN, getMainLine } from "@/utils/chess";
import { getTabFile, saveToFile } from "@/utils/tabs";
import DetachedEval from "../common/DetachedEval";
import GameNotation from "../common/GameNotation";
import MoveControls from "../common/MoveControls";
import { TreeStateContext } from "../common/TreeStateContext";
import AnalysisPanel from "../panels/analysis/AnalysisPanel";
import ReportModal from "../panels/analysis/ReportModal";
import ReportPanel from "../panels/analysis/ReportPanel";
import InfoPanel from "../panels/info/InfoPanel";
import PracticePanel from "../panels/practice/PracticePanel";
import Board from "./Board";
import BoardControls from "./BoardControls";
import EditingCard from "./EditingCard";
import EvalListener from "./EvalListener";

function BoardAnalysis() {
  const { t } = useTranslation();

  const [editingMode, setEditingMode] = useAtom(currentBoardEditingAtom);
  const toggleEditingMode = useCallback(
    (value?: boolean) => {
      setEditingMode((current) => value ?? !current);
    },
    [setEditingMode],
  );
  const [selectedPiece, setSelectedPiece] = useState<Piece | null>(null);
  const [currentTab, setCurrentTab] = useAtom(currentTabAtom);
  const setTabs = useSetAtom(tabsAtom);
  const tabFile = getTabFile(currentTab);
  const hasPersistentOrigin = currentTab?.gameOrigin.kind !== "none";
  const autoSave = useAtomValue(autoSaveAtom);
  const { documentDir } = useLoaderData({ from: "/" });
  const boardRef = useRef(null);

  const store = useContext(TreeStateContext)!;

  const dirty = useStore(store, (s) => s.dirty);

  const reset = useStore(store, (s) => s.reset);
  const clearShapes = useStore(store, (s) => s.clearShapes);
  const setAnnotation = useStore(store, (s) => s.setAnnotation);

  const saveFile = useCallback(async () => {
    try {
      await saveToFile({
        dir: documentDir,
        setTabs,
        tab: currentTab,
        store,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      notifications.show({ title: t("Common.Error"), message, color: "red" });
    }
  }, [setTabs, currentTab, documentDir, store, t]);
  const userSaveFile = useCallback(async () => {
    try {
      const saved = await saveToFile({
        dir: documentDir,
        setTabs,
        tab: currentTab,
        store,
        isUserSave: true,
      });
      if (saved) {
        notifications.show({
          message: t("Common.Saved", { defaultValue: "PGN saved" }),
          color: "green",
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      notifications.show({ title: t("Common.Error"), message, color: "red" });
    }
  }, [setTabs, currentTab, documentDir, store, t]);
  useEffect(() => {
    if (hasPersistentOrigin && autoSave && dirty) {
      saveFile();
    }
  }, [hasPersistentOrigin, saveFile, autoSave, dirty]);

  const addGame = useCallback(() => {
    if (!tabFile) return;
    setCurrentTab((prev) => {
      if (prev.gameOrigin.kind !== "file" && prev.gameOrigin.kind !== "temp_file") {
        return prev;
      }
      return {
        ...prev,
        gameOrigin: {
          ...prev.gameOrigin,
          gameNumber: prev.gameOrigin.file.numGames,
          file: {
            ...prev.gameOrigin.file,
            numGames: prev.gameOrigin.file.numGames + 1,
          },
        },
      };
    });
    reset();
    const appended = `\n\n${defaultPGN()}\n\n`;
    if (tabFile.path.startsWith("content://")) {
      void commands.writeTextToPath(tabFile.path, appended, true);
    } else {
      writeTextFile(tabFile.path, appended, {
        append: true,
      });
    }
  }, [setCurrentTab, reset, tabFile]);

  const [, enable] = useAtom(enableAllAtom);
  const allEnabled = useAtomValue(allEnabledAtom);

  const keyMap = useAtomValue(keyMapAtom);

  const [, setAnalysisTab] = useAtom(currentAnalysisTabAtom);
  const [currentTabSelected, setCurrentTabSelected] = useAtom(currentTabSelectedAtom);
  const [reportingMode, setReportModalOpen] = useAtom(currentReportModalOpenAtom);
  const activeTab = useAtomValue(activeTabAtom);
  const root = useStore(store, (s) => s.root);
  const setReportInProgress = useStore(store, (s) => s.setReportInProgress);
  const practiceTabSelected = useAtomValue(currentPracticeTabAtom);
  const isRepertoire = tabFile?.metadata.type === "repertoire";
  const practicing = currentTabSelected === "practice" && practiceTabSelected === "train";
  const practiceState = useAtomValue(practiceStateAtom);
  const isPracticeRating = practicing && practiceState.phase === "correct";

  const setPracticePath = useStore(store, (s) => s.setPracticePath);
  useEffect(() => {
    if (!practicing) {
      setPracticePath(null);
    }
  }, [practicing, setPracticePath]);

  useHotkeys([
    [keyMap.SAVE_FILE.keys, () => userSaveFile()],
    [keyMap.CLEAR_SHAPES.keys, () => clearShapes()],
  ]);
  useHotkeys([
    [keyMap.ANNOTATION_BRILLIANT.keys, () => !isPracticeRating && setAnnotation("!!")],
    [keyMap.ANNOTATION_GOOD.keys, () => !isPracticeRating && setAnnotation("!")],
    [keyMap.ANNOTATION_INTERESTING.keys, () => !isPracticeRating && setAnnotation("!?")],
    [keyMap.ANNOTATION_DUBIOUS.keys, () => !isPracticeRating && setAnnotation("?!")],
    [keyMap.ANNOTATION_MISTAKE.keys, () => !isPracticeRating && setAnnotation("?")],
    [keyMap.ANNOTATION_BLUNDER.keys, () => !isPracticeRating && setAnnotation("??")],
    [
      keyMap.PRACTICE_TAB.keys,
      () => {
        isRepertoire && setCurrentTabSelected("practice");
      },
    ],
    [keyMap.ANALYSIS_TAB.keys, () => setCurrentTabSelected("engines")],
    [
      keyMap.GENERATE_REPORT.keys,
      (e) => {
        setCurrentTabSelected("report");
        setAnalysisTab("report");
        setReportModalOpen(true);
        e.preventDefault();
      },
    ],
    [keyMap.INFO_TAB.keys, () => setCurrentTabSelected("info")],
    [
      keyMap.TOGGLE_ALL_ENGINES.keys,
      (e) => {
        enable(!allEnabled);
        e.preventDefault();
      },
    ],
  ]);

  const isCompact = useAtomValue(isCompactLayoutAtom);
  const resolvedTab =
    currentTabSelected === "analysis" ||
    currentTabSelected === "annotate" ||
    currentTabSelected === "database" ||
    (!isCompact && currentTabSelected === "moves")
      ? isRepertoire
        ? "practice"
        : "engines"
      : currentTabSelected;

  const boardControlsBar = (
    <BoardControls
      editingMode={editingMode}
      toggleEditingMode={toggleEditingMode}
      dirty={dirty}
      saveFile={userSaveFile}
      layout="horizontal"
    />
  );

  const notationPanel = editingMode ? (
    <EditingCard
      boardRef={boardRef}
      setEditingMode={toggleEditingMode}
      selectedPiece={selectedPiece}
      setSelectedPiece={setSelectedPiece}
    />
  ) : (
    <Stack h="100%" gap="xs">
      <DetachedEval />
      <GameNotation
        topBar
        controls={
          isCompact ? undefined : (
            <BoardControls
              editingMode={editingMode}
              toggleEditingMode={toggleEditingMode}
              dirty={dirty}
              saveFile={userSaveFile}
            />
          )
        }
      />
      <MoveControls />
    </Stack>
  );

  return (
    <>
      <EvalListener />
      <ReportModal
        tab={activeTab!}
        initialFen={root.fen}
        moves={getMainLine(root)}
        reportingMode={reportingMode}
        closeReportingMode={() => setReportModalOpen(false)}
        setInProgress={setReportInProgress}
      />
      <Portal target="#left" style={{ height: "100%" }}>
        <Board
          practicing={practicing}
          editingMode={editingMode}
          boardRef={boardRef}
          selectedPiece={selectedPiece}
        />
      </Portal>
      <Portal target="#topRight" style={{ height: "100%" }}>
        <Paper
          withBorder
          style={{
            height: "100%",
            display: "flex",
            flexDirection: "column",
          }}
          pos="relative"
        >
          <Tabs
            w="100%"
            h="100%"
            value={resolvedTab}
            onChange={(v) => setCurrentTabSelected(v || (isRepertoire ? "practice" : "engines"))}
            keepMounted={false}
            activateTabWithKeyboard={false}
            style={{
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
              overflow: "hidden",
            }}
            styles={{
              tabLabel: {
                flex: 0,
              },
              tab: {
                display: "flex",
                justifyContent: "center",
                gap: isCompact ? "0.2rem" : "0.3rem",
                paddingInline: isCompact ? "8px" : undefined,
                fontSize: isCompact ? "0.8rem" : undefined,
                whiteSpace: "nowrap",
                flexShrink: 0,
              },
            }}
          >
            <Group
              wrap="nowrap"
              gap={4}
              pr={isCompact ? 4 : 0}
              align="center"
              style={{
                flexShrink: 0,
                borderBottom: isCompact ? "1px solid var(--mantine-color-default-border)" : undefined,
              }}
            >
              <Tabs.List
                grow
                style={{
                  flex: 1,
                  minWidth: 0,
                  flexWrap: "nowrap",
                  overflowX: isCompact ? "auto" : undefined,
                  scrollbarWidth: isCompact ? "none" : undefined,
                  borderBottom: isCompact ? "none" : undefined,
                }}
              >
                {isRepertoire && (
                  <Tabs.Tab
                    value="practice"
                    aria-label={t("Board.Tabs.Practice")}
                    leftSection={isCompact ? undefined : <IconTargetArrow size="1rem" />}
                  >
                    {isCompact ? <IconTargetArrow size="1.2rem" /> : t("Board.Tabs.Practice")}
                  </Tabs.Tab>
                )}
                <Tabs.Tab
                  value="engines"
                  aria-label={t("Board.Analysis.Engines")}
                  leftSection={isCompact ? undefined : <IconCpu size="1rem" />}
                >
                  {isCompact ? <IconCpu size="1.2rem" /> : t("Board.Analysis.Engines")}
                </Tabs.Tab>
                <Tabs.Tab
                  value="report"
                  aria-label={t("Board.Analysis.Report")}
                  leftSection={isCompact ? undefined : <IconChartBar size="1rem" />}
                >
                  {isCompact ? <IconChartBar size="1.2rem" /> : t("Board.Analysis.Report")}
                </Tabs.Tab>
                <Tabs.Tab
                  value="info"
                  aria-label={t("Board.Tabs.Info")}
                  leftSection={isCompact ? undefined : <IconInfoCircle size="1rem" />}
                >
                  {isCompact ? <IconInfoCircle size="1.2rem" /> : t("Board.Tabs.Info")}
                </Tabs.Tab>
                {isCompact && (
                  <Tabs.Tab
                    value="moves"
                    aria-label={t("Board.Tabs.Moves", { defaultValue: "Moves" })}
                  >
                    <IconListNumbers size="1.2rem" />
                  </Tabs.Tab>
                )}
              </Tabs.List>
              {isCompact && <LandscapeNavDrawer inline />}
            </Group>
            {isRepertoire && (
              <Tabs.Panel value="practice" flex={1} style={{ minHeight: 0, overflowY: "auto" }}>
                <PracticePanel />
              </Tabs.Panel>
            )}
            <Tabs.Panel value="engines" flex={1} style={{ minHeight: 0, overflowY: "hidden" }}>
              <AnalysisPanel mode="engines" />
            </Tabs.Panel>
            <Tabs.Panel value="report" flex={1} style={{ minHeight: 0, overflowY: "auto" }}>
              <ReportPanel />
            </Tabs.Panel>
            <Tabs.Panel value="info" flex={1} style={{ minHeight: 0, overflowY: "auto" }}>
              <InfoPanel addGame={addGame} boardControls={isCompact ? boardControlsBar : undefined} />
            </Tabs.Panel>
            {isCompact && (
              <Tabs.Panel value="moves" flex={1} p="xs" style={{ minHeight: 0, overflow: "hidden" }}>
                {notationPanel}
              </Tabs.Panel>
            )}
          </Tabs>
        </Paper>
      </Portal>
      {!isCompact && (
        <Portal target="#bottomRight" style={{ height: "100%" }}>
          {notationPanel}
        </Portal>
      )}
    </>
  );
}

export default BoardAnalysis;
