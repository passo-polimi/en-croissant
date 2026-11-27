import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import { ANDROID_BUNDLED_ENGINES } from "@/utils/androidEngines";

let initialized = false;

export function isMobilePreview(): boolean {
  if (typeof window === "undefined") return false;
  if (import.meta.env.VITE_MOBILE_PREVIEW === "1") return true;
  try {
    return new URLSearchParams(window.location.search).has("mobile");
  } catch {
    return false;
  }
}

export function initMobilePreviewMocks(): void {
  if (initialized || typeof window === "undefined") return;
  if ("__TAURI_INTERNALS__" in window) return;
  initialized = true;

  const memFiles = new Map<string, string>([
    ["/mock-appdata/engines/engines.json", JSON.stringify(ANDROID_BUNDLED_ENGINES)],
  ]);
  const memDirs = new Set<string>([
    "/mock-appdata",
    "/mock-appdata/engines",
    "/mock-appdata/db",
    "/mock-appdata/puzzles",
    "/mock-docs/EnCroissant",
  ]);

  mockWindows("main");

  // Provide minimal plugin-os internals in case @tauri-apps/plugin-os wasn't aliased (e.g. ?mobile=1 on plain pnpm start-vite)
  (window as unknown as Record<string, unknown>).__TAURI_OS_PLUGIN_INTERNALS__ = {
    platform: "android",
    osType: "linux",
    arch: "aarch64",
    version: "15",
    family: "unix",
    exeExtension: "",
    eol: "\n",
  };

  mockIPC((cmd, args) => {
    const payload = (args ?? {}) as Record<string, unknown>;

    switch (cmd) {
      // App / OS / Window / Log / Event
      case "plugin:app|version":
        return "0.16.1";
      case "plugin:os|platform":
        return "android";
      case "plugin:log|log":
        return null;
      case "plugin:event|listen":
        return 1;
      case "plugin:event|unlisten":
        return null;
      case "plugin:deep-link|get_current":
        return [];
      case "plugin:cli|get_matches":
        return { args: { file: { occurrences: 0, value: null } } };
      case "plugin:window|is_fullscreen":
        return false;
      case "plugin:window|set_fullscreen":
      case "plugin:window|set_decorations":
      case "plugin:window|show":
      case "plugin:window|close":
        return null;

      // Path plugin
      case "plugin:path|resolve_directory": {
        const dir = payload.directory as number | string | undefined;
        if (dir === 21 || dir === "AppData") return "/mock-appdata";
        if (dir === 5 || dir === "Document") return "/mock-docs";
        if (dir === 11 || dir === "Home") return "/mock-home";
        if (dir === 25 || dir === "AppLog") return "/mock-logs";
        return "/mock-appdata";
      }
      case "plugin:path|resolve": {
        const paths = (payload.paths as string[] | undefined) ?? [];
        return paths
          .join("/")
          .replace(/\/+/g, "/");
      }

      // FS plugin
      case "plugin:fs|exists": {
        const p = String(payload.path ?? "");
        return memFiles.has(p) || memDirs.has(p);
      }
      case "plugin:fs|mkdir": {
        const p = String(payload.path ?? "");
        memDirs.add(p);
        return null;
      }
      case "plugin:fs|read_text_file": {
        const p = String(payload.path ?? "");
        if (memFiles.has(p)) {
          return memFiles.get(p)!;
        }
        throw new Error(`Mock FS: file not found: ${p}`);
      }
      case "plugin:fs|write_text_file": {
        const p = String(payload.path ?? "");
        const contents = String(payload.contents ?? "");
        memFiles.set(p, contents);
        return null;
      }
      case "plugin:fs|read_dir":
        return [];

      // App Tauri commands
      case "close_splashscreen":
      case "kill_engines":
      case "kill_engine":
      case "stop_engine":
        return null;
      case "get_databases":
        return [];
      case "get_sound_server_port":
        return 0;
      case "get_players_game_info":
      case "get_game":
      case "get_tournaments":
        return [];
      default:
        return null;
    }
  });
}
