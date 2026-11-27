/// <reference types="vitest/config" />
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { defineConfig } from "vite";
import * as os from "node:os";

const isDebug = !!process.env.TAURI_ENV_DEBUG;
const host = process.env.TAURI_DEV_HOST;

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    const isMobilePreview =
        mode === "development" && process.env.VITE_MOBILE_PREVIEW === "1";

    return {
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
        sourcemap: isDebug ? "inline" : false,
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
