import { describe, expect, it } from "vitest";
import { volumeAfterShortcut } from "./mediaShortcuts";

describe("media shortcut volume steps", () => {
  it("changes volume by five percent", () => {
    expect(volumeAfterShortcut(0.5, 1)).toBeCloseTo(0.55);
    expect(volumeAfterShortcut(0.5, -1)).toBeCloseTo(0.45);
  });

  it("clamps volume at both ends", () => {
    expect(volumeAfterShortcut(0.99, 1)).toBe(1);
    expect(volumeAfterShortcut(0.01, -1)).toBe(0);
  });
});
