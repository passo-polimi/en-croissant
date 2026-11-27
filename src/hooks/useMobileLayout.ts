import { platform } from "@tauri-apps/plugin-os";
import { useEffect, useState } from "react";

export type MobileLayoutMode = "portrait" | "landscape" | "desktop";

export function detectIsMobileDevice(): boolean {
  if (typeof window === "undefined") return false;

  if (import.meta.env.DEV) {
    if (
      import.meta.env.VITE_MOBILE_PREVIEW === "1" ||
      new URLSearchParams(window.location.search).has("mobile")
    ) {
      return true;
    }
  }

  try {
    const p = platform();
    if (p === "android" || p === "ios") {
      return true;
    }
  } catch {
    // Non-Tauri environment
  }

  if (typeof window.matchMedia === "function") {
    try {
      if (window.matchMedia("(pointer: coarse)").matches) {
        return true;
      }
    } catch {
      // Ignore matchMedia errors in test environments
    }
  }

  return false;
}

export function computeMobileLayout(
  isMobile: boolean,
  width: number,
  height: number,
): MobileLayoutMode {
  if (!isMobile) return "desktop";
  if (width > 0 && height > 0 && width > height) {
    return "landscape";
  }
  return "portrait";
}

export function useMobileLayout(): MobileLayoutMode {
  const [mode, setMode] = useState<MobileLayoutMode>(() => {
    if (typeof window === "undefined") return "desktop";
    return computeMobileLayout(
      detectIsMobileDevice(),
      window.innerWidth,
      window.innerHeight,
    );
  });

  useEffect(() => {
    const update = () => {
      const w = window.visualViewport?.width ?? window.innerWidth;
      const h = window.visualViewport?.height ?? window.innerHeight;
      const next = computeMobileLayout(detectIsMobileDevice(), w, h);
      setMode(next);

      const root = document.documentElement;
      root.style.setProperty("--app-w", `${Math.round(w)}px`);
      root.style.setProperty("--app-h", `${Math.round(h)}px`);
      if (next === "landscape") {
        root.style.setProperty(
          "--board-size",
          `min(calc(${Math.round(h)}px - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 8px), calc(${Math.round(w)}px - var(--safe-left, 0px) - var(--safe-right, 0px) - 320px))`,
        );
      } else if (next === "portrait") {
        root.style.setProperty(
          "--board-size",
          `min(${Math.round(w)}px, calc(${Math.round(h)}px - 280px))`,
        );
      }
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);

  return mode;
}
