import { useEffect, useState } from "react";
import { useMobileLayout } from "@/hooks/useMobileLayout";

interface DebugMetrics {
  innerW: number;
  innerH: number;
  vvW: number;
  vvH: number;
  vvScale: number;
  dpr: number;
  orientation: "portrait" | "landscape";
  safeTop: string;
  safeBottom: string;
  safeLeft: string;
  safeRight: string;
}

function readMetrics(): DebugMetrics {
  const vv = window.visualViewport;
  const cs = getComputedStyle(document.documentElement);
  return {
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    vvW: Math.round(vv?.width ?? window.innerWidth),
    vvH: Math.round(vv?.height ?? window.innerHeight),
    vvScale: Number((vv?.scale ?? 1).toFixed(2)),
    dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
    orientation: window.innerWidth >= window.innerHeight ? "landscape" : "portrait",
    safeTop: cs.getPropertyValue("--safe-top").trim() || "0px",
    safeBottom: cs.getPropertyValue("--safe-bottom").trim() || "0px",
    safeLeft: cs.getPropertyValue("--safe-left").trim() || "0px",
    safeRight: cs.getPropertyValue("--safe-right").trim() || "0px",
  };
}

export function MobileDebugOverlay({ activeLayout }: { activeLayout?: string }) {
  const layoutMode = useMobileLayout();
  const [enabled] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).has("debug");
  });
  const [metrics, setMetrics] = useState<DebugMetrics>(() =>
    typeof window !== "undefined"
      ? readMetrics()
      : {
          innerW: 0,
          innerH: 0,
          vvW: 0,
          vvH: 0,
          vvScale: 1,
          dpr: 1,
          orientation: "portrait",
          safeTop: "0px",
          safeBottom: "0px",
          safeLeft: "0px",
          safeRight: "0px",
        },
  );

  useEffect(() => {
    if (!enabled) return;
    const update = () => setMetrics(readMetrics());
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      data-testid="mobile-debug-overlay"
      style={{
        position: "fixed",
        top: 4,
        right: 4,
        zIndex: 99999,
        pointerEvents: "none",
        background: "rgba(0, 0, 0, 0.78)",
        color: "#00ff88",
        fontFamily: "monospace",
        fontSize: "10px",
        lineHeight: 1.3,
        padding: "4px 6px",
        borderRadius: 4,
        border: "1px solid rgba(0,255,136,0.35)",
      }}
    >
      <div>
        {metrics.innerW}x{metrics.innerH} | vv:{metrics.vvW}x{metrics.vvH}@{metrics.vvScale} | dpr:{metrics.dpr}
      </div>
      <div>
        {metrics.orientation} | layout:{activeLayout ?? layoutMode}
      </div>
      <div>
        safe t:{metrics.safeTop} b:{metrics.safeBottom} l:{metrics.safeLeft} r:{metrics.safeRight}
      </div>
    </div>
  );
}
