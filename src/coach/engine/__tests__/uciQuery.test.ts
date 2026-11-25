import { describe, it, expect, vi, beforeEach } from "vitest";
import type { BestMoves, BestMovesPayload } from "@/bindings/generated";

type ListenerCb = (event: { payload: BestMovesPayload }) => void;

const listeners: ListenerCb[] = [];
const mockGetBestMoves = vi.fn();
const mockStopEngine = vi.fn((_engine: string, _tab: string) =>
  Promise.resolve({ status: "ok", data: null })
);

vi.mock("@/bindings", () => ({
  commands: {
    getBestMoves: (...args: unknown[]) => mockGetBestMoves(...args),
    stopEngine: (engine: string, tab: string) => mockStopEngine(engine, tab),
  },
  events: {
    bestMovesPayload: {
      listen: vi.fn(async (cb: ListenerCb) => {
        listeners.push(cb);
        return () => {
          const idx = listeners.indexOf(cb);
          if (idx !== -1) listeners.splice(idx, 1);
        };
      }),
    },
  },
}));

import { queryUciBestMoves } from "../uciQuery";

function emitPayload(payload: BestMovesPayload) {
  for (const cb of [...listeners]) {
    cb({ payload });
  }
}

const sampleLine: BestMoves = {
  nodes: 1200,
  depth: 10,
  score: { value: { type: "cp", value: 42 }, wdl: null },
  uciMoves: ["e2e4", "e7e5"],
  sanMoves: ["e4", "e5"],
  multipv: 1,
  nps: 50000,
};

describe("queryUciBestMoves", () => {
  beforeEach(() => {
    listeners.length = 0;
    mockGetBestMoves.mockReset();
    mockStopEngine.mockClear();
  });

  it("captures progressive and final bestMovesPayload events even when getBestMoves returns null", async () => {
    mockGetBestMoves.mockImplementation(async () => {
      setTimeout(() => {
        emitPayload({
          engine: "coach_analyst",
          tab: "tab-1",
          fen: "startfen",
          moves: [],
          progress: 50,
          bestLines: [{ ...sampleLine, depth: 5 }],
        });
        emitPayload({
          engine: "coach_analyst",
          tab: "tab-1",
          fen: "startfen",
          moves: [],
          progress: 100,
          bestLines: [sampleLine],
        });
      }, 10);
      return { status: "ok", data: null };
    });

    const progressUpdates: number[] = [];
    const result = await queryUciBestMoves({
      engineId: "coach_analyst",
      enginePath: "/mock/stockfish",
      tabId: "tab-1",
      fen: "startfen",
      goMode: { t: "Depth", c: 10 },
      onProgress: (_lines, p) => progressUpdates.push(p),
    });

    expect(result).toHaveLength(1);
    expect(result[0].uciMoves[0]).toBe("e2e4");
    expect(progressUpdates).toEqual([50, 100]);
  });

  it("ignores payloads from other tabs, engines, or FENs", async () => {
    mockGetBestMoves.mockImplementation(async () => {
      setTimeout(() => {
        // Stale payload for different FEN
        emitPayload({
          engine: "coach_analyst",
          tab: "tab-1",
          fen: "otherfen",
          moves: [],
          progress: 100,
          bestLines: [{ ...sampleLine, uciMoves: ["a2a3"] }],
        });
        // Matching payload
        emitPayload({
          engine: "coach_analyst",
          tab: "tab-1",
          fen: "targetfen",
          moves: [],
          progress: 100,
          bestLines: [sampleLine],
        });
      }, 10);
      return { status: "ok", data: null };
    });

    const result = await queryUciBestMoves({
      engineId: "coach_analyst",
      enginePath: "/mock/stockfish",
      tabId: "tab-1",
      fen: "targetfen",
      goMode: { t: "Depth", c: 10 },
    });

    expect(result[0].uciMoves[0]).toBe("e2e4");
  });

  it("cancels cleanly via AbortSignal and invokes stopEngine", async () => {
    mockGetBestMoves.mockImplementation(() => new Promise(() => {})); // Never resolves (like first UCI spawn)
    const controller = new AbortController();

    const promise = queryUciBestMoves({
      engineId: "coach_opponent",
      enginePath: "/mock/stockfish",
      tabId: "tab-2",
      fen: "fen-x",
      goMode: { t: "Time", c: 300 },
      signal: controller.signal,
    });

    setTimeout(() => controller.abort(), 15);
    const result = await promise;

    expect(result).toEqual([]);
    expect(mockStopEngine).toHaveBeenCalledWith("coach_opponent", "tab-2");
  });
});
