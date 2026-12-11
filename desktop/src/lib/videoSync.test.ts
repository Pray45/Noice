import { describe, expect, it } from "vitest";
import { syncVideo } from "./videoSync";

describe("syncVideo", () => {
  it("does not seek when drift is within 250 ms", () => {
    expect(syncVideo(10, 10.2, true)).toEqual({ type: "play" });
    expect(syncVideo(10, 9.75, false)).toEqual({ type: "pause" });
  });

  it("seeks to the audio position when drift exceeds the tolerance", () => {
    expect(syncVideo(10, 10.251, true)).toEqual({ type: "seek", time: 10 });
    expect(syncVideo(0, 0.5, false)).toEqual({ type: "seek", time: 0 });
  });

  it("does not repeatedly seek after the video has caught up", () => {
    const first = syncVideo(42, 40, true);
    const next = syncVideo(42, 41.9, true);
    expect(first).toEqual({ type: "seek", time: 42 });
    expect(next).toEqual({ type: "play" });
  });

  it("ignores non-finite positions", () => {
    expect(syncVideo(Number.NaN, 1, true)).toEqual({ type: "none" });
    expect(syncVideo(1, Number.POSITIVE_INFINITY, false)).toEqual({ type: "none" });
  });
});
