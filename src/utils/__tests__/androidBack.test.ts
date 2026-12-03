import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/bindings", () => ({
  commands: {
    killEngines: vi.fn().mockResolvedValue({ status: "ok", data: null }),
    abortGame: vi.fn().mockResolvedValue({ status: "ok", data: null }),
  },
}));

import { commands } from "@/bindings";
import {
  cleanupTabResources,
  registerAndroidBackHandler,
  tryConsumeAndroidBack,
} from "../androidBack";
import { ANDROID_BUNDLED_ENGINES } from "../androidEngines";

describe("androidBack & engine lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = "";
    sessionStorage.clear();
  });

  it("invokes registered back handlers in LIFO order", () => {
    const order: string[] = [];
    const unreg1 = registerAndroidBackHandler(() => {
      order.push("first");
      return true;
    });
    const unreg2 = registerAndroidBackHandler(() => {
      order.push("second");
      return true;
    });

    expect(tryConsumeAndroidBack()).toBe(true);
    expect(order).toEqual(["second"]);

    unreg2();
    expect(tryConsumeAndroidBack()).toBe(true);
    expect(order).toEqual(["second", "first"]);

    unreg1();
    expect(tryConsumeAndroidBack()).toBe(false);
  });

  it("clears sessionStorage and calls killEngines + abortGame even if one rejects", async () => {
    sessionStorage.setItem("tab-123", "cached-tree");
    vi.mocked(commands.killEngines).mockRejectedValueOnce(new Error("broken pipe"));

    await cleanupTabResources("tab-123");

    expect(sessionStorage.getItem("tab-123")).toBeNull();
    expect(commands.killEngines).toHaveBeenCalledWith("tab-123");
    expect(commands.abortGame).toHaveBeenCalledWith("tab-123-game");
  });

  it("only marks Stockfish as loaded=true among Android bundled engines", () => {
    const loadedIds = ANDROID_BUNDLED_ENGINES.filter((e) => e.loaded).map((e) => e.id);
    expect(loadedIds).toEqual(["bundled-stockfish-android"]);

    const maiaEngines = ANDROID_BUNDLED_ENGINES.filter((e) => e.id.startsWith("bundled-maia-"));
    expect(maiaEngines.length).toBe(3);
    for (const maia of maiaEngines) {
      expect(maia.loaded).toBe(false);
      expect(maia.enabled).toBe(false);
    }
  });
});
