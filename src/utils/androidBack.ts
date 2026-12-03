import { useEffect, useRef } from "react";
import { commands } from "@/bindings";

type BackHandler = () => boolean;

const backHandlers: BackHandler[] = [];

export function registerAndroidBackHandler(handler: BackHandler): () => void {
  backHandlers.push(handler);
  return () => {
    const idx = backHandlers.lastIndexOf(handler);
    if (idx !== -1) {
      backHandlers.splice(idx, 1);
    }
  };
}

/**
 * Registers a LIFO back-button handler (e.g. for portrait detail views or local modals).
 * When active is true and the handler returns true, default Android back navigation is suppressed.
 */
export function useAndroidBackHandler(active: boolean, onBack: () => void) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    return registerAndroidBackHandler(() => {
      onBackRef.current();
      return true;
    });
  }, [active]);
}

/**
 * Attempts to dismiss the topmost open Mantine Modal, Drawer, Popover, or Menu,
 * or invoke the topmost registered LIFO back handler.
 * Returns true if an overlay/handler consumed the back press.
 */
export function tryConsumeAndroidBack(): boolean {
  for (let i = backHandlers.length - 1; i >= 0; i--) {
    if (backHandlers[i]()) {
      return true;
    }
  }

  // Check for any visible Mantine Modal or Drawer
  const dialogs = document.querySelectorAll<HTMLElement>(
    '.mantine-Modal-content, .mantine-Drawer-content, [role="dialog"]',
  );
  for (let i = dialogs.length - 1; i >= 0; i--) {
    const dialog = dialogs[i];
    const style = window.getComputedStyle(dialog);
    if (style.display !== "none" && style.visibility !== "hidden" && dialog.offsetParent !== null) {
      const closeBtn = dialog.querySelector<HTMLButtonElement>(
        ".mantine-Modal-close, .mantine-Drawer-close",
      );
      if (closeBtn) {
        closeBtn.click();
        return true;
      }
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }),
      );
      return true;
    }
  }

  return false;
}

export async function cleanupTabResources(tabId: string): Promise<void> {
  try {
    sessionStorage.removeItem(tabId);
  } catch {
    // ignore storage errors
  }
  await Promise.allSettled([
    commands.killEngines(tabId),
    commands.abortGame(`${tabId}-game`),
  ]);
}
