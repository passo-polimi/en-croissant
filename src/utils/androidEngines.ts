import { platform } from "@tauri-apps/plugin-os";
import { getDefaultStore } from "jotai";
import { enginesAtom } from "@/state/atoms";
import type { LocalEngine } from "./engines";

const ANDROID_BUNDLED_ENGINES: LocalEngine[] = [
    {
        type: "local",
        id: "bundled-stockfish-android",
        name: "Stockfish",
        version: "17",
        path: "bundled:stockfish",
        image: null,
        elo: null,
        loaded: false,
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
        enabled: true,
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
        enabled: true,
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
        enabled: true,
        go: { t: "Nodes", c: 1 },
        settings: [
            { name: "WeightsFile", value: "bundled:maia-1900.pb.gz" },
            { name: "MultiPV", value: 1 },
        ],
    },
];

/**
 * On Android first boot, seed the engines atom with bundled Stockfish + Maia engines.
 * No-op on desktop or if engines are already populated.
 */
export function seedAndroidEnginesIfNeeded(): void {
    try {
        if (platform() !== "android") return;
    } catch {
        return;
    }

    const store = getDefaultStore();
    const current = store.get(enginesAtom);

    // Already has engines — not first boot
    if (current && current.length > 0) return;

    store.set(enginesAtom, ANDROID_BUNDLED_ENGINES);
}
