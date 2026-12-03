import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import { ActionIcon, Box, ScrollArea, SegmentedControl, Tabs } from "@mantine/core";
import { useElementSize, useHotkeys } from "@mantine/hooks";
import { IconPlus } from "@tabler/icons-react";
import { useAtom, useAtomValue, useSetAtom, useStore } from "jotai";
import { type ReactNode, startTransition, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Mosaic, type MosaicNode } from "react-mosaic-component";
import { match } from "ts-pattern";
import { commands } from "@/bindings";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LandscapeNavDrawer } from "@/components/Sidebar";
import { type MobileLayoutMode, useMobileLayout } from "@/hooks/useMobileLayout";
import { activeTabAtom, isCompactLayoutAtom, showTabBarAtom, tabsAtom } from "@/state/atoms";
import { keyMapAtom } from "@/state/keybinds";
import { createDebouncedSessionStorage } from "@/state/store/debouncedStorage";
import { createTreeStore } from "@/state/store/tree";
import { cleanupTabResources } from "@/utils/androidBack";
import { createTab, genID, isPersistentGameOrigin, type Tab } from "@/utils/tabs";
import type { TreeState } from "@/utils/treeReducer";
import { unwrap } from "@/utils/unwrap";
import BoardAnalysis from "../boards/BoardAnalysis";
import BoardGame from "../boards/BoardGame";
import { TreeStateProvider } from "../common/TreeStateContext";
import Puzzles from "../puzzles/Puzzles";
import { BoardCoach } from "@/coach/ui/BoardCoach";
import { BoardTab } from "./BoardTab";
import ConfirmChangesModal from "./ConfirmChangesModal";
import NewTabHome from "./NewTabHome";

import "react-mosaic-component/react-mosaic-component.css";

import "@/styles/react-mosaic.css";
import { platform } from "@tauri-apps/plugin-os";
import { atomWithStorage } from "jotai/utils";
import classes from "./BoardsPage.module.css";

const treeStorage = createDebouncedSessionStorage<TreeState>();

export default function BoardsPage() {
  const { t } = useTranslation();

  const [tabs, setTabs] = useAtom(tabsAtom);
  const [activeTab, setActiveTab] = useAtom(activeTabAtom);
  const atomStore = useStore();
  const [pendingClose, setPendingClose] = useState<string | null>(null);
  const pendingTab = tabs.find((tab) => tab.value === pendingClose);

  useEffect(() => {
    if (tabs.length === 0) {
      createTab({
        tab: { name: t("Tab.NewTab"), type: "new" },
        setTabs,
        setActiveTab,
      });
    }
  }, [tabs, setActiveTab, setTabs, t]);

  const closeTab = useCallback(
    async (value: string | null, forced?: boolean) => {
      if (pendingClose && !forced) return;
      if (value !== null) {
        const tabs = atomStore.get(tabsAtom);
        const activeTab = atomStore.get(activeTabAtom);
        const closedTab = tabs.find((tab) => tab.value === value);
        if (!closedTab) return;
        if (!forced && closedTab.type === "analysis" && isPersistentGameOrigin(closedTab)) {
          if (treeStorage.getItem(value)?.state?.dirty) {
            setPendingClose(value);
            return;
          }
        }
        if (value === activeTab) {
          const index = tabs.findIndex((tab) => tab.value === value);
          if (tabs.length > 1) {
            if (index === tabs.length - 1) {
              startTransition(() => setActiveTab(tabs[index - 1].value));
            } else {
              startTransition(() => setActiveTab(tabs[index + 1].value));
            }
          } else {
            startTransition(() => setActiveTab(null));
          }
        }
        startTransition(() => setTabs((prev) => prev.filter((tab) => tab.value !== value)));
        await cleanupTabResources(value);
      }
    },
    [atomStore, pendingClose, setTabs, setActiveTab],
  );

  function selectTab(index: number) {
    setActiveTab(tabs[Math.min(index, tabs.length - 1)].value);
  }

  function cycleTabs(reverse = false) {
    const index = tabs.findIndex((tab) => tab.value === activeTab);
    if (reverse) {
      if (index === 0) {
        setActiveTab(tabs[tabs.length - 1].value);
      } else {
        setActiveTab(tabs[index - 1].value);
      }
    } else {
      if (index === tabs.length - 1) {
        setActiveTab(tabs[0].value);
      } else {
        setActiveTab(tabs[index + 1].value);
      }
    }
  }

  const renameTab = useCallback(
    (value: string, name: string) => {
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.value === value) {
            return { ...tab, name };
          }
          return tab;
        }),
      );
    },
    [setTabs],
  );

  const duplicateTab = useCallback(
    (value: string) => {
      const id = genID();
      const tab = tabs.find((tab) => tab.value === value);
      if (sessionStorage.getItem(value)) {
        sessionStorage.setItem(id, sessionStorage.getItem(value) || "");
      }

      if (tab) {
        setTabs((prev) => [
          ...prev,
          {
            name: tab.name,
            value: id,
            type: tab.type,
            gameOrigin: tab.gameOrigin,
          },
        ]);
        startTransition(() => setActiveTab(id));
      }
    },
    [tabs, setTabs, setActiveTab],
  );

  useEffect(() => {
    if (platform() !== "macos") return;

    const handler = (e: KeyboardEvent) => {
      if (e.metaKey && e.key.toLowerCase() === "w") {
        e.preventDefault();
        e.stopPropagation();
        closeTab(activeTab);
      }
    };

    window.addEventListener("keydown", handler, { capture: true });

    return () => window.removeEventListener("keydown", handler, { capture: true });
  }, [activeTab, closeTab]);

  const keyMap = useAtomValue(keyMapAtom);
  const showTabBar = useAtomValue(showTabBarAtom);
  const layoutMode = useMobileLayout();
  const isMobile = layoutMode !== "desktop";
  const showTopTabsRow = !isMobile && (showTabBar || tabs.length > 1);

  const handleSetActiveTab = useCallback(
    (v: string) => {
      startTransition(() => setActiveTab(v));
    },
    [setActiveTab],
  );
  useHotkeys([
    [keyMap.CLOSE_TAB.keys, () => closeTab(activeTab)],
    [keyMap.CYCLE_TABS.keys, () => cycleTabs()],
    [keyMap.REVERSE_CYCLE_TABS.keys, () => cycleTabs(true)],
    ["alt+1", () => selectTab(0)],
    ["ctrl+1", () => selectTab(0)],
    ["alt+2", () => selectTab(1)],
    ["ctrl+2", () => selectTab(1)],
    ["alt+3", () => selectTab(2)],
    ["ctrl+3", () => selectTab(2)],
    ["alt+4", () => selectTab(3)],
    ["ctrl+4", () => selectTab(3)],
    ["alt+5", () => selectTab(4)],
    ["ctrl+5", () => selectTab(4)],
    ["alt+6", () => selectTab(5)],
    ["ctrl+6", () => selectTab(5)],
    ["alt+7", () => selectTab(6)],
    ["ctrl+7", () => selectTab(6)],
    ["alt+8", () => selectTab(7)],
    ["ctrl+8", () => selectTab(7)],
    ["alt+9", () => selectTab(tabs.length - 1)],
    ["ctrl+9", () => selectTab(tabs.length - 1)],
  ]);

  return (
    <Tabs
      value={activeTab}
      onChange={(v) => setActiveTab(v)}
      keepMounted={false}
      className={classes.tabsContainer}
    >
      {pendingTab && (
        <ConfirmChangesModal
          opened
          tab={pendingTab}
          getStore={() => {
            const state = treeStorage.getItem(pendingTab.value)?.state;
            return state && createTreeStore(undefined, state);
          }}
          onClose={() => setPendingClose(null)}
          onConfirm={() => closeTab(pendingTab.value, true)}
        />
      )}
      {showTopTabsRow && (
        <div
          style={
            isMobile
              ? {
                  display: "flex",
                  alignItems: "center",
                  height: 38,
                  maxHeight: 40,
                  width: "100%",
                  overflow: "hidden",
                  paddingRight: layoutMode === "landscape" ? 6 : 0,
                  gap: 4,
                  flexShrink: 0,
                }
              : undefined
          }
        >
        <ScrollArea
          scrollbarSize={isMobile ? 2 : 6}
          className={classes.tabsHeader}
          style={isMobile ? { flex: 1, minWidth: 0, height: 38 } : undefined}
        >
          <DragDropContext
            onDragEnd={({ destination, source }) =>
              destination?.index !== undefined &&
              setTabs((prev) => {
                const result = Array.from(prev);
                const [removed] = result.splice(source.index, 1);
                result.splice(destination.index, 0, removed);
                return result;
              })
            }
          >
            <Droppable droppableId="droppable" direction="horizontal">
              {(provided) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  style={{ display: "flex", alignItems: "center" }}
                >
                  {tabs.map((tab, i) => (
                    <Draggable key={tab.value} draggableId={tab.value} index={i}>
                      {(provided) => (
                        <div
                          ref={(el) => {
                            provided.innerRef(el);
                            if (el && activeTab === tab.value && isMobile) {
                              el.scrollIntoView({ inline: "center", block: "nearest" });
                            }
                          }}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                        >
                          <BoardTab
                            tab={tab}
                            tabType={tab.type}
                            setActiveTab={handleSetActiveTab}
                            closeTab={closeTab}
                            renameTab={renameTab}
                            duplicateTab={duplicateTab}
                            selected={activeTab === tab.value}
                          />
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                  {!isMobile && (
                    <>
                      <ActionIcon
                        variant="default"
                        radius={0}
                        onClick={() =>
                          createTab({
                            tab: {
                              name: t("Tab.NewTab"),
                              type: "new",
                            },
                            setTabs,
                            setActiveTab,
                          })
                        }
                        classNames={{
                          root: classes.newTab,
                        }}
                      >
                        <IconPlus />
                      </ActionIcon>
                      <div className={classes.tabsFiller} />
                    </>
                  )}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </ScrollArea>
        {isMobile && (
          <>
            <ActionIcon
              variant="default"
              radius={0}
              h={38}
              w={40}
              aria-label={t("Tab.NewTab")}
              onClick={() =>
                createTab({
                  tab: {
                    name: t("Tab.NewTab"),
                    type: "new",
                  },
                  setTabs,
                  setActiveTab,
                })
              }
              style={{ flexShrink: 0 }}
            >
              <IconPlus size={18} />
            </ActionIcon>
            {layoutMode === "landscape" && <LandscapeNavDrawer inline />}
          </>
        )}
        </div>
      )}
      {tabs.map((tab) => (
        <Tabs.Panel
          key={tab.value}
          value={tab.value}
          h="100%"
          w="100%"
          pb={isMobile ? 0 : "sm"}
          px={isMobile ? 0 : "xs"}
          style={{ minHeight: 0, overflow: "hidden" }}
        >
          <ErrorBoundary fallbackTitle={t("Common.Error", { defaultValue: "Tab error" })}>
            <TabSwitch tab={tab} />
          </ErrorBoundary>
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}

type ViewId = "left" | "topRight" | "bottomRight";

const fullLayout: { [viewId: string]: ReactNode } = {
  left: <div id="left" />,
  topRight: <div id="topRight" />,
  bottomRight: <div id="bottomRight" />,
};

interface WindowsState {
  currentNode: MosaicNode<ViewId> | null;
}

const defaultWideNode: MosaicNode<ViewId> = {
  direction: "row",
  first: "left",
  second: {
    direction: "column",
    first: "topRight",
    second: "bottomRight",
  },
};

const defaultCompactNode: MosaicNode<ViewId> = {
  direction: "column",
  first: "left",
  second: "topRight",
  splitPercentage: 50,
};

const windowsStateAtom = atomWithStorage<WindowsState>("windowsState", {
  currentNode: defaultWideNode,
});

const compactWindowsStateAtom = atomWithStorage<WindowsState>("compactWindowsState", {
  currentNode: defaultCompactNode,
});

function MobileBoardShell({
  layoutMode,
  topLabel,
  bottomLabel,
  hidePaneSwitch = false,
}: {
  layoutMode: Exclude<MobileLayoutMode, "desktop">;
  topLabel: string;
  bottomLabel: string;
  hidePaneSwitch?: boolean;
}) {
  const [activePane, setActivePane] = useState<"topRight" | "bottomRight">("topRight");
  const isLandscape = layoutMode === "landscape";

  return (
    <Box
      style={{
        display: "flex",
        flexDirection: isLandscape ? "row" : "column",
        width: "100%",
        height: "100%",
        gap: isLandscape ? "8px" : "4px",
        overflow: "hidden",
      }}
    >
      <Box
        id="left"
        style={
          isLandscape
            ? {
                height: "100%",
                aspectRatio: "1 / 1",
                maxWidth: "calc(100% - 288px)",
                flexShrink: 0,
                minHeight: 0,
                minWidth: 0,
              }
            : {
                width: "100%",
                height: "min(calc(100vw + 24px), 50dvh)",
                flexShrink: 0,
                minHeight: 0,
              }
        }
      />
      <Box
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          minHeight: 0,
          minWidth: isLandscape ? 280 : 0,
          gap: "4px",
          paddingLeft: isLandscape ? 0 : "6px",
          paddingRight: isLandscape ? "4px" : "6px",
          paddingBottom: isLandscape ? 0 : "4px",
          overflow: "hidden",
        }}
      >
        {!hidePaneSwitch && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              flexShrink: 0,
            }}
          >
            <SegmentedControl
              size="xs"
              value={activePane}
              onChange={(v) => setActivePane(v as "topRight" | "bottomRight")}
              data={[
                { label: topLabel, value: "topRight" },
                { label: bottomLabel, value: "bottomRight" },
              ]}
              style={{ flex: 1, minWidth: 0 }}
              styles={{
                root: { flexShrink: 0 },
                label: { minHeight: 36, display: "flex", alignItems: "center", justifyContent: "center" },
              }}
            />
            <LandscapeNavDrawer inline />
          </div>
        )}
        <Box
          style={{
            flex: 1,
            minHeight: 0,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <Box
            id="topRight"
            style={{
              height: "100%",
              overflowY: "auto",
              display: hidePaneSwitch || activePane === "topRight" ? "block" : "none",
            }}
          />
          <Box
            id="bottomRight"
            style={{
              height: "100%",
              overflowY: "auto",
              display: !hidePaneSwitch && activePane === "bottomRight" ? "block" : "none",
            }}
          />
        </Box>
      </Box>
    </Box>
  );
}

function TabSwitch({
  tab,
}: {
  tab: Tab;
}) {
  const { t } = useTranslation();
  const { ref: containerRef, width } = useElementSize();
  const layoutMode = useMobileLayout();
  const setIsCompactLayout = useSetAtom(isCompactLayoutAtom);
  const isCompact = layoutMode !== "desktop" || (width > 0 && width < 850);

  useEffect(() => {
    setIsCompactLayout(isCompact);
  }, [isCompact, setIsCompactLayout]);

  const [windowsState, setWindowsState] = useAtom(windowsStateAtom);
  const [compactWindowsState, setCompactWindowsState] = useAtom(compactWindowsStateAtom);

  const currentLayoutNode = isCompact
    ? (compactWindowsState.currentNode ?? defaultCompactNode)
    : (windowsState.currentNode ?? defaultWideNode);

  const handleLayoutChange = useCallback(
    (currentNode: MosaicNode<ViewId> | null) => {
      if (isCompact) {
        setCompactWindowsState({ currentNode });
      } else {
        setWindowsState({ currentNode });
      }
    },
    [isCompact, setCompactWindowsState, setWindowsState],
  );

  const renderBoardLayout = (topLabel: string, bottomLabel: string, hidePaneSwitch = false) =>
    layoutMode !== "desktop" ? (
      <MobileBoardShell
        layoutMode={layoutMode}
        topLabel={topLabel}
        bottomLabel={bottomLabel}
        hidePaneSwitch={hidePaneSwitch}
      />
    ) : (
      <Mosaic<ViewId>
        renderTile={(id) => fullLayout[id]}
        value={currentLayoutNode}
        onChange={handleLayoutChange}
        resize={{ minimumPaneSizePercentage: 0 }}
      />
    );

  const movesLabel = t("Board.Tabs.Moves", { defaultValue: "Moves" });

  return (
    <Box ref={containerRef} w="100%" h="100%">
      {match(tab.type)
        .with("new", () => <NewTabHome id={tab.value} />)
        .with("play", () => (
          <TreeStateProvider id={tab.value}>
            {renderBoardLayout(
              t("Home.Card.PlayChess.Button", { defaultValue: "Play" }),
              movesLabel,
              true,
            )}
            <BoardGame />
          </TreeStateProvider>
        ))
        .with("analysis", () => (
          <TreeStateProvider id={tab.value}>
            {renderBoardLayout(
              t("Board.Tabs.Analysis", { defaultValue: "Analysis" }),
              movesLabel,
              true,
            )}
            <BoardAnalysis />
          </TreeStateProvider>
        ))
        .with("puzzles", () => (
          <TreeStateProvider id={tab.value}>
            {renderBoardLayout("Puzzle", movesLabel, true)}
            <Puzzles id={tab.value} />
          </TreeStateProvider>
        ))
        .with("coach", () => (
          <TreeStateProvider id={tab.value}>
            {renderBoardLayout("Coach", movesLabel, true)}
            <BoardCoach tabId={tab.value} />
          </TreeStateProvider>
        ))
        .exhaustive()}
    </Box>
  );
}
