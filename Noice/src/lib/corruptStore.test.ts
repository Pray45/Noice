import { describe, expect, it } from "vitest";
import { CORRUPT_NOTICE_WINDOW_MS, shouldShowCorruptNotice } from "./corruptStore";

const NOW = 1_800_000_000_000;

describe("shouldShowCorruptNotice", () => {
  it("is false when no copies exist", () => {
    expect(shouldShowCorruptNotice([], NOW)).toBe(false);
  });

  it("is true for a copy made a minute ago", () => {
    expect(shouldShowCorruptNotice([{ name: "player", at_ms: NOW - 60_000 }], NOW)).toBe(true);
  });

  it("is true for a copy exactly seven days old", () => {
    expect(shouldShowCorruptNotice([{ name: "player", at_ms: NOW - CORRUPT_NOTICE_WINDOW_MS }], NOW)).toBe(true);
  });

  it("is false when every copy is older than seven days", () => {
    const old = [{ name: "player", at_ms: NOW - CORRUPT_NOTICE_WINDOW_MS - 1 }];
    expect(shouldShowCorruptNotice(old, NOW)).toBe(false);
  });

  it("is true when any one copy is recent", () => {
    const copies = [
      { name: "library", at_ms: NOW - 30 * 24 * 60 * 60 * 1000 },
      { name: "player", at_ms: NOW - 1_000 },
    ];
    expect(shouldShowCorruptNotice(copies, NOW)).toBe(true);
  });
});
