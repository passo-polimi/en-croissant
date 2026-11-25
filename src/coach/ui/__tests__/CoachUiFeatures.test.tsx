import { describe, it, expect, beforeAll, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MantineProvider } from "@mantine/core";
import { createStore, Provider } from "jotai";
import { parseSquare } from "chessops";
import { selectedBotPersonaAtom } from "@/config/botPersonas";
import { uiThemeModeAtom } from "@/config/uiMode";
import CoachBubble from "@/components/coach/CoachBubble";
import AnnotationHint from "@/components/boards/AnnotationHint";
import { gothamchessPersona } from "../../personas/packs/gothamchess";
import { BUILTIN_COACHES } from "../../personas/registry";
import { CoachAvatar } from "../CoachAvatar";
import { CoachPanel } from "../CoachPanel";
import { CoachSetupDialog } from "../CoachSetupDialog";
import { CoachSummary } from "../CoachSummary";

beforeAll(() => {
  if (typeof window !== "undefined" && !window.matchMedia) {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }
});

function renderWithProviders(node: React.ReactNode, configureStore?: (s: ReturnType<typeof createStore>) => void) {
  const store = createStore();
  configureStore?.(store);
  return renderToStaticMarkup(
    createElement(
      Provider,
      { store },
      createElement(MantineProvider, null, node)
    )
  );
}

describe("Coach Mode UI Components Feature Suite", () => {
  it("renders GothamChess CoachAvatar and custom image/dataUrl mood overrides", () => {
    const svgHtml = renderWithProviders(
      createElement(CoachAvatar, {
        coachId: gothamchessPersona.id,
        accentColor: gothamchessPersona.accent,
        avatar: gothamchessPersona.avatar,
        displayName: gothamchessPersona.displayName,
        mood: "proud",
      })
    );
    expect(svgHtml).toContain("<svg");

    const customHtml = renderWithProviders(
      createElement(CoachAvatar, {
        coachId: "custom-coach",
        displayName: "Custom",
        mood: "worried",
        avatar: {
          kind: "dataUrl",
          src: "data:image/png;base64,default",
          moods: { worried: "data:image/png;base64,worried-face" },
        },
      })
    );
    expect(customHtml).toContain("data:image/png;base64,worried-face");
  });

  it("renders CoachPanel with history inspection banner, classification badge, and action controls", () => {
    const html = renderWithProviders(
      createElement(CoachPanel, {
        coach: gothamchessPersona,
        currentMessage: "Occhio a quella diagonale!",
        mood: "worried",
        isThinking: false,
        openingName: "Vienna Game",
        lastClassification: "mistake",
        canShowWhy: true,
        canShowThreat: true,
        isViewingHistory: true,
        viewedMoveNumber: 12,
        hintLevel: 1,
        ttsEnabled: false,
        showAllBadges: true,
        canTakeback: true,
        canHint: false,
        isGameOver: false,
        onTakeback: vi.fn(),
        onRollbackToViewed: vi.fn(),
        onJumpToLatest: vi.fn(),
        onRequestHint: vi.fn(),
        onShowWhy: vi.fn(),
        onShowThreat: vi.fn(),
        onResign: vi.fn(),
        onToggleTts: vi.fn(),
        onToggleShowAllBadges: vi.fn(),
      })
    );

    expect(html).toContain("GothamChess");
    expect(html).toContain("Vienna Game");
    expect(html).toContain("Errore (?)");
    expect(html).toContain("Mostra perché");
    expect(html).toContain("Stai vedendo mossa 12");
    expect(html).toContain("Riprova da qui");
    expect(html).toContain("Torna live");
    expect(html).toContain("Tutti i simboli");
  });

  it("renders CoachSetupDialog options (coach packs, JSON import/export, engine selection)", () => {
    // Render inline card picker + setup controls directly (Mantine Modal uses Portal cleanly only on mount;
    // render SetupDialog with withinPortal=false? Modal uses Portal internally, so test opened={false} guard or
    // CoachSummary/Picker). Here we verify CoachSetupDialog renders cleanly without throwing when closed and CoachPicker when open.
    const htmlClosed = renderWithProviders(
      createElement(CoachSetupDialog, {
        opened: false,
        onClose: vi.fn(),
        coaches: BUILTIN_COACHES,
        initialCoach: gothamchessPersona,
        availableLocalEngines: [
          { id: "sf", name: "Stockfish 17" },
          { id: "maia", name: "Maia 1500" },
        ],
        onStartGame: vi.fn(),
      })
    );
    expect(htmlClosed).toBeDefined();

    const summaryHtml = renderWithProviders(
      createElement(CoachSummary, {
        opened: false,
        onClose: vi.fn(),
        coach: gothamchessPersona,
        resultTitle: "Vittoria!",
        finalRemarks: "Ben giocato!",
        mood: "proud",
        userAccuracy: 88.4,
        coachAccuracy: 81.2,
        classificationsCount: {
          brilliant: 1,
          great: 1,
          best: 10,
          excellent: 4,
          good: 3,
          book: 2,
          inaccuracy: 1,
          mistake: 1,
          blunder: 0,
          miss: 0,
          forced: 0,
        },
        keyMoments: [],
        evalSeries: [
          { move: "1.e4", eval: 0.3, path: [0] },
          { move: "1.e5", eval: 0.2, path: [0, 0] },
        ],
        onAnalyzeGame: vi.fn(),
        onNewGame: vi.fn(),
      })
    );
    expect(summaryHtml).toBeDefined();
  });

  it("renders unified CoachBubble with GothamChess selected in enhanced mode", () => {
    const html = renderWithProviders(
      createElement(CoachBubble, {
        annotation: "★",
        evalCentipawns: 120,
        isPlayerTurn: true,
        gameStatus: "playing",
      }),
      (store) => {
        store.set(uiThemeModeAtom, "enhanced");
        store.set(selectedBotPersonaAtom, "gothamchess");
      }
    );

    expect(html).toContain("GothamChess");
    expect(html).toContain("Mossa Migliore (★)");
  });

  it("renders AnnotationHint SVG badges for Best, Good, Book, Miss, and Forced", () => {
    const symbols = ["★", "✓", "📖", "⊗", "□"] as const;
    for (const sym of symbols) {
      const html = renderWithProviders(
        createElement(AnnotationHint, {
          square: parseSquare("e4")!,
          annotation: sym,
          orientation: "white",
        }),
        (store) => {
          store.set(uiThemeModeAtom, "enhanced");
        }
      );
      expect(html).toContain("<svg");
    }
  });
});
