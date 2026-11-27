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
      setMode(
        computeMobileLayout(
          detectIsMobileDevice(),
          window.innerWidth,
          window.innerHeight,
        ),
      );
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return mode;
}
