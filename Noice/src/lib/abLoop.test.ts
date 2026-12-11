import { describe, expect, it } from "vitest";
import { loopAfterTrackChange, loopPosition } from "./abLoop";

describe("A-B loop", () => {
  it("seeks back to A at or after B", () => {
    const loop = { start: 12, end: 28 };
    expect(loopPosition(27.9, loop)).toBeNull();
    expect(loopPosition(28, loop)).toBe(12);
  });

  it("rejects ranges shorter than one second", () => {
    expect(loopPosition(12, { start: 10, end: 11 })).toBeNull();
    expect(loopPosition(12, { start: 10, end: 10.5 })).toBeNull();
  });

  it("rejects incomplete ranges", () => {
    expect(loopPosition(12, { start: 10, end: null })).toBeNull();
    expect(loopPosition(12, { start: null, end: 20 })).toBeNull();
  });

  it("does not loop after clearing on a track change", () => {
    const cleared = loopAfterTrackChange("track-a", "track-b", { start: 12, end: 28 });
    expect(cleared).toEqual({ start: null, end: null });
    expect(loopPosition(28, cleared)).toBeNull();
  });
});
