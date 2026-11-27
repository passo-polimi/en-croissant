import { describe, expect, it } from "vitest";
import { computeMobileLayout } from "../useMobileLayout";

describe("computeMobileLayout", () => {
  it("always returns desktop when not a mobile device regardless of dimensions", () => {
    expect(computeMobileLayout(false, 360, 800)).toBe("desktop");
    expect(computeMobileLayout(false, 844, 390)).toBe("desktop");
    expect(computeMobileLayout(false, 1920, 1080)).toBe("desktop");
  });

  it("returns portrait on mobile when height >= width", () => {
    expect(computeMobileLayout(true, 360, 640)).toBe("portrait");
    expect(computeMobileLayout(true, 390, 844)).toBe("portrait");
    expect(computeMobileLayout(true, 412, 915)).toBe("portrait");
  });

  it("returns landscape on mobile when width > height, even around 844-915px", () => {
    expect(computeMobileLayout(true, 800, 360)).toBe("landscape");
    expect(computeMobileLayout(true, 844, 390)).toBe("landscape");
    expect(computeMobileLayout(true, 915, 412)).toBe("landscape");
  });
});
