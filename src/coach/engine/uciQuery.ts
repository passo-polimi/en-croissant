import { commands, events, type BestMoves, type GoMode } from "@/bindings";

export interface UciQueryParams {
  engineId: string;
  enginePath: string;
  tabId: string;
  fen: string;
  moves?: string[];
  goMode: GoMode;
  multiPv?: number;
  extraOptions?: Array<{ name: string; value: string }>;
  timeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (bestLines: BestMoves[], progress: number) => void;
}

/**
 * Runs a UCI search using En Croissant's backend `commands.getBestMoves`
 * and subscribes to `events.bestMovesPayload` before invoking the command,
 * ensuring progressive and final (`progress >= 100`) evaluations are always captured.
 */
export async function queryUciBestMoves({
  engineId,
  enginePath,
  tabId,
  fen,
  moves = [],
  goMode,
  multiPv = 3,
  extraOptions = [],
  timeoutMs = 15000,
  signal,
  onProgress,
}: UciQueryParams): Promise<BestMoves[]> {
  if (!enginePath || signal?.aborted) {
    return [];
  }

  const normalizedMoves = [...moves];
  const mergedOptions = [
    ...extraOptions.filter((opt) => opt.name !== "MultiPV"),
    { name: "MultiPV", value: String(multiPv) },
  ];

  let settled = false;
  let latestLines: BestMoves[] = [];
  let unlistenFn: (() => void) | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    if (unlistenFn) {
      try {
        unlistenFn();
      } catch {
        // Ignore unlisten errors
      }
      unlistenFn = null;
    }
    if (signal) {
      signal.removeEventListener("abort", onAbort);
    }
  };

  let resolvePromise!: (lines: BestMoves[]) => void;
  const resultPromise = new Promise<BestMoves[]>((resolve) => {
    resolvePromise = resolve;
  });

  const finish = (lines: BestMoves[]) => {
    if (settled) return;
    settled = true;
    cleanup();
    resolvePromise(lines);
  };

  const onAbort = () => {
    if (settled) return;
    settled = true;
    cleanup();
    commands.stopEngine(engineId, tabId).catch(() => {});
    resolvePromise([]);
  };

  if (signal) {
    signal.addEventListener("abort", onAbort, { once: true });
  }

  // Attach listener BEFORE calling getBestMoves to prevent missing early payloads
  try {
    unlistenFn = await events.bestMovesPayload.listen(({ payload }) => {
      if (settled || signal?.aborted) return;
      if (
        payload.engine !== engineId ||
        payload.tab !== tabId ||
        payload.fen !== fen
      ) {
        return;
      }

      if (
        payload.moves.length !== normalizedMoves.length ||
        payload.moves.some((m, idx) => m !== normalizedMoves[idx])
      ) {
        return;
      }

      if (payload.bestLines.length > 0) {
        latestLines = payload.bestLines;
        onProgress?.(payload.bestLines, payload.progress);
      }

      if (payload.progress >= 100 && !settled) {
        finish(latestLines);
      }
    });
  } catch {
    // If event listener fails (e.g. non-Tauri environment), finish gracefully
    finish([]);
    return resultPromise;
  }

  if (signal?.aborted) {
    onAbort();
    return resultPromise;
  }

  timeoutId = setTimeout(() => {
    if (!settled) {
      commands.stopEngine(engineId, tabId).catch(() => {});
      finish(latestLines);
    }
  }, timeoutMs);

  // Trigger backend engine command; note that on first call it loops until process exit,
  // while subsequent calls stop/reconfigure and return Ok(None) immediately.
  commands
    .getBestMoves(engineId, enginePath, tabId, goMode, {
      fen,
      moves: normalizedMoves,
      extraOptions: mergedOptions,
    })
    .then((res) => {
      if (settled || signal?.aborted) return;
      if (res.status === "ok" && res.data) {
        const [progress, cachedLines] = res.data;
        if (cachedLines.length > 0) {
          latestLines = cachedLines;
          onProgress?.(cachedLines, progress);
        }
        if (progress >= 100) {
          finish(latestLines);
        }
      } else if (res.status === "error") {
        finish(latestLines);
      }
    })
    .catch(() => {
      finish(latestLines);
    });

  return resultPromise;
}
