import { platform } from "@tauri-apps/plugin-os";
import type { LocalEngine } from "./engines";

export const ANDROID_BUNDLED_ENGINES: LocalEngine[] = [
    {
        type: "local",
        id: "bundled-stockfish-android",
        name: "Stockfish",
        version: "17",
        path: "bundled:stockfish",
        image: null,
        elo: null,
        loaded: true,
        enabled: true,
        go: { t: "Depth", c: 20 },
        settings: [
            { name: "Threads", value: 2 },
            { name: "Hash", value: 64 },
            { name: "MultiPV", value: 1 },
        ],
    },
    {
        type: "local",
        id: "bundled-maia-1100-android",
        name: "Maia 1100",
        version: "1.0",
        path: "bundled:lc0",
        image: null,
        elo: 1100,
        loaded: false,
        enabled: false,
        go: { t: "Nodes", c: 1 },
        settings: [
            { name: "WeightsFile", value: "bundled:maia-1100.pb.gz" },
            { name: "MultiPV", value: 1 },
        ],
    },
    {
        type: "local",
        id: "bundled-maia-1500-android",
        name: "Maia 1500",
        version: "1.0",
        path: "bundled:lc0",
        image: null,
        elo: 1500,
        loaded: false,
        enabled: false,
        go: { t: "Nodes", c: 1 },
        settings: [
            { name: "WeightsFile", value: "bundled:maia-1500.pb.gz" },
            { name: "MultiPV", value: 1 },
        ],
    },
    {
        type: "local",
        id: "bundled-maia-1900-android",
        name: "Maia 1900",
        version: "1.0",
        path: "bundled:lc0",
        image: null,
        elo: 1900,
        loaded: false,
        enabled: false,
        go: { t: "Nodes", c: 1 },
        settings: [
            { name: "WeightsFile", value: "bundled:maia-1900.pb.gz" },
            { name: "MultiPV", value: 1 },
        ],
    },
];

export function isAndroidPlatform(): boolean {
    if (import.meta.env.DEV && typeof window !== "undefined") {
        if (
            import.meta.env.VITE_MOBILE_PREVIEW === "1" ||
            new URLSearchParams(window.location.search).has("mobile")
        ) {
            return true;
        }
    }
    try {
        return platform() === "android";
    } catch {
        return false;
    }
}
