import { atom } from "jotai";
import { commands } from "@/bindings";
import type { LocalEngine } from "@/utils/engines";

export interface EngineHealthStatus {
  id: string;
  ok: boolean;
  name?: string;
  error?: string;
  elapsedMs: number;
  checkedAt: number;
}

export const engineHealthAtom = atom<Record<string, EngineHealthStatus>>({});

async function runSingleCheck(engine: LocalEngine, timeoutMs = 3000): Promise<EngineHealthStatus> {
  const started = performance.now();
  try {
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout (${timeoutMs} ms)`)), timeoutMs),
    );
    const res = await Promise.race([
      commands.getEngineConfig(engine.path),
      timeoutPromise,
    ]);
    const elapsedMs = Math.round(performance.now() - started);
    if (res.status === "ok") {
      return {
        id: engine.id,
        ok: true,
        name: res.data.name || engine.name,
        elapsedMs,
        checkedAt: Date.now(),
      };
    }
    return {
      id: engine.id,
      ok: false,
      error: String(res.error || "Errore sconosciuto"),
      elapsedMs,
      checkedAt: Date.now(),
    };
  } catch (err) {
    return {
      id: engine.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      elapsedMs: Math.round(performance.now() - started),
      checkedAt: Date.now(),
    };
  }
}

export async function verifyEngineHealth(engine: LocalEngine): Promise<EngineHealthStatus> {
  const first = await runSingleCheck(engine, 3000);
  if (first.ok) return first;
  // Retry once for cold start / native library extraction
  await new Promise((r) => setTimeout(r, 250));
  return runSingleCheck(engine, 4000);
}
