import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const phase = process.argv[2] || "before";
const outDir = path.resolve("docs/android/screens/bugfix-1", phase);
const BASE_URL = "http://127.0.0.1:1420";

const VIEWPORTS = [
  // Portrait
  { name: "360x640", width: 360, height: 640 },
  { name: "360x800", width: 360, height: 800 },
  { name: "390x844", width: 390, height: 844 },
  { name: "412x915", width: 412, height: 915 },
  // Landscape
  { name: "800x360", width: 800, height: 360 },
  { name: "844x390", width: 844, height: 390 },
  { name: "915x412", width: 915, height: 412 },
];

async function isServerUp() {
  try {
    const res = await fetch(BASE_URL);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureDevServer() {
  if (await isServerUp()) {
    return null;
  }
  const child = spawn("pnpm", ["exec", "vite", "--port", "1420", "--host", "127.0.0.1"], {
    env: { ...process.env, VITE_MOBILE_PREVIEW: "1" },
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr.on("data", (d) => process.stderr.write(d));
  for (let i = 0; i < 60; i++) {
    if (await isServerUp()) return child;
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error("Vite dev server did not start within 30s");
}

function makeTabSession(type, name) {
  const id = `shot_${type}`;
  return {
    tabs: JSON.stringify([{ name, value: id, type, gameOrigin: { kind: "none" } }]),
    activeTab: JSON.stringify(id),
  };
}

const SCREENS = [
  { key: "home", route: "/", tab: null },
  { key: "play", route: "/", tab: makeTabSession("play", "Partita") },
  { key: "analysis", route: "/", tab: makeTabSession("analysis", "Analisi") },
  { key: "puzzles", route: "/", tab: makeTabSession("puzzles", "Puzzle") },
  { key: "coach", route: "/", tab: makeTabSession("coach", "Coach") },
  { key: "databases", route: "/databases", tab: null },
  { key: "files", route: "/files", tab: null },
  { key: "engines", route: "/engines", tab: null },
  { key: "settings", route: "/settings", tab: null },
];

async function main() {
  await fs.mkdir(outDir, { recursive: true });
  const server = await ensureDevServer();
  const errors = [];

  const browser = await chromium.launch({ headless: true });
  try {
    // Warm up Vite dependency pre-bundling on first request
    const warmCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const warmPage = await warmCtx.newPage();
    await warmPage.goto(`${BASE_URL}/?mobile=1&debug=1`, { waitUntil: "domcontentloaded", timeout: 90000 });
    await warmPage.waitForTimeout(1000);
    await warmCtx.close();

    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
      });

      for (const screen of SCREENS) {
        const page = await context.newPage();
        page.on("pageerror", (err) => {
          errors.push(`[${vp.name}/${screen.key}] pageerror: ${err.message}`);
        });
        page.on("console", (msg) => {
          if (msg.type() === "error") {
            errors.push(`[${vp.name}/${screen.key}] console.error: ${msg.text()}`);
          }
        });

        await page.addInitScript((tabData) => {
          sessionStorage.clear();
          if (tabData) {
            sessionStorage.setItem("tabs", tabData.tabs);
            sessionStorage.setItem("activeTab", tabData.activeTab);
          }
        }, screen.tab);

        const url = `${BASE_URL}${screen.route}?mobile=1&debug=1`;
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
        await page.waitForTimeout(1200);

        const filename = `${screen.key}_${vp.name}.png`;
        await page.screenshot({ path: path.join(outDir, filename), fullPage: false });
        await page.close();
      }

      await context.close();
      console.log(`Captured ${SCREENS.length} screens for ${vp.name}`);
    }
  } finally {
    await browser.close();
    if (server && server.pid) {
      if (process.platform === "win32") {
        spawn("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        server.kill();
      }
    }
  }

  const logPath = path.join(outDir, "_console_errors.txt");
  await fs.writeFile(logPath, errors.length ? errors.join("\n") : "NO_ERRORS\n", "utf8");
  console.log(`Done. ${errors.length} console/page errors logged to ${logPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
