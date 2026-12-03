/// <reference types="vitest/config" />
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";
import * as os from "node:os";

const isDebug = !!process.env.TAURI_ENV_DEBUG;
const host = process.env.TAURI_DEV_HOST;

function splitTopLevelCssValues(value: string): string[] {
    const parts: string[] = [];
    let current = "";
    let depth = 0;
    for (const ch of value.trim()) {
        if (ch === "(") depth++;
        else if (ch === ")") depth = Math.max(0, depth - 1);
        if (/\s/.test(ch) && depth === 0) {
            if (current) {
                parts.push(current);
                current = "";
            }
        } else {
            current += ch;
        }
    }
    if (current) parts.push(current);
    return parts;
}

function logicalCssFallbackPlugin() {
    const seen = new WeakSet<object>();
    const map: Record<string, string[]> = {
        "inset-inline-start": ["left"],
        "inset-inline-end": ["right"],
        "inset-inline": ["left", "right"],
        "padding-inline-start": ["padding-left"],
        "padding-inline-end": ["padding-right"],
        "padding-inline": ["padding-left", "padding-right"],
        "margin-inline-start": ["margin-left"],
        "margin-inline-end": ["margin-right"],
        "margin-inline": ["margin-left", "margin-right"],
        "border-inline-start": ["border-left"],
        "border-inline-end": ["border-right"],
        "border-inline-start-width": ["border-left-width"],
        "border-inline-end-width": ["border-right-width"],
        "border-inline-start-color": ["border-left-color"],
        "border-inline-end-color": ["border-right-color"],
    };
    return {
        postcssPlugin: "logical-css-fallback",
        Declaration(decl: {
            prop: string;
            value: string;
            cloneBefore: (opts: { prop: string; value: string }) => unknown;
        }) {
            if (seen.has(decl)) return;
            seen.add(decl);
            const targets = map[decl.prop];
            if (!targets) return;
            if (targets.length === 2) {
                const parts = splitTopLevelCssValues(decl.value);
                if (parts.length === 1 || parts.length === 2) {
                    const first = decl.cloneBefore({ prop: targets[0], value: parts[0] });
                    const second = decl.cloneBefore({
                        prop: targets[1],
                        value: parts[1] ?? parts[0],
                    });
                    if (first && typeof first === "object") seen.add(first);
                    if (second && typeof second === "object") seen.add(second);
                }
            } else {
                const inserted = decl.cloneBefore({ prop: targets[0], value: decl.value });
                if (inserted && typeof inserted === "object") seen.add(inserted);
            }
        },
    };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    const isMobilePreview =
        mode === "development" && process.env.VITE_MOBILE_PREVIEW === "1";

    return {
    css: {
        postcss: {
            plugins: [logicalCssFallbackPlugin()],
        },
    },
    plugins: [
        tanstackRouter({
            target: "react",
        }),
        react({ compiler: true }),
    ],
    server: {
        port: 1420,
        strictPort: true,
        host: host || false,
        hmr: host
            ? {
                  protocol: "ws",
                  host,
                  port: 1421,
              }
            : undefined,
        watch: {
            ignored: ["**/src-tauri/**"],
        },
    },
    build: {
        minify: isDebug ? false : "esbuild",
        sourcemap: isDebug && process.env.TAURI_ENV_PLATFORM !== "android" ? "inline" : false,
        target: process.env.TAURI_ENV_PLATFORM == "windows" || process.env.TAURI_ENV_PLATFORM == "android" ? "chrome105" : "safari13",
    },
    resolve: {
        alias: {
            "@": resolve(import.meta.dirname, "./src"),
            ...(isMobilePreview
                ? {
                      "@tauri-apps/plugin-os": resolve(
                          import.meta.dirname,
                          "./src/dev/mockPluginOs.ts",
                      ),
                  }
                : {}),
        },
    },
    test: {
        environment: "jsdom",
    },
    define: {
        "import.meta.env.VITE_PLATFORM": JSON.stringify(
            isMobilePreview ? "android" : process.env.TAURI_ENV_PLATFORM || os.platform(),
        ),
    },
    };
});
