import { beforeEach, describe, expect, it, vi } from "vitest";

const { audio, playStream, play, pause, seekTo, setVolume, setMuted } = vi.hoisted(() => ({
  audio: new Audio(),
  playStream: vi.fn(async (_id: string, _title: string, _from: number, _meta: unknown) => {}),
  play: vi.fn(),
  pause: vi.fn(),
  seekTo: vi.fn(),
  setVolume: vi.fn(),
  setMuted: vi.fn(),
}));

vi.mock("../lib/audio", () => ({
  audio,
  playStream,
  play,
  pause,
  seekTo,
  setVolume,
  setMuted,
}));

vi.mock("../lib/persist", () => ({
  persistStorage: () => ({
    getItem: async () => null,
    setItem: async () => {},
    removeItem: async () => {},
  }),
}));

import { finishBlend, resetFailureRun, skipFailedTrack, usePlayer } from "./player";
import type { Track } from "../types";

const track = (i: number): Track => ({ id: `t${i}`, title: `Track ${i}`, artist: "Artist", thumb: null });
const initial = usePlayer.getState();
const ids = () => usePlayer.getState().queue.map((item) => item.id);
const lastLoaded = () => playStream.mock.calls.at(-1)?.[0];

beforeEach(() => {
  vi.clearAllMocks();
  usePlayer.setState(initial, true);
  usePlayer.setState({ queue: [0, 1, 2, 3, 4, 5].map(track), index: 0, playing: false });
  resetFailureRun();
});

describe("removing the current song while paused", () => {
  it("does not keep the removed song loaded, so Play starts the new current song", () => {
    usePlayer.setState({ index: 1 });
    usePlayer.getState().removeAt(1);
    expect(pause).toHaveBeenCalled();
    expect(ids()).toEqual(["t0", "t2", "t3", "t4", "t5"]);
    expect(usePlayer.getState().index).toBe(1);
    expect(usePlayer.getState().playing).toBe(false);

    usePlayer.getState().toggle();
    expect(lastLoaded()).toBe("t2");
    expect(usePlayer.getState().playing).toBe(true);
  });
});

describe("finishBlend guard", () => {
  const end = { position: 0, duration: 100, ended: false };

  it("does nothing when the queue was cleared during the blend", () => {
    usePlayer.setState({ queue: [], index: 0, playing: false });
    expect(() => finishBlend({ id: "t2", title: "Track 2", index: 2 }, end)).not.toThrow();
    expect(usePlayer.getState().queue).toEqual([]);
    expect(usePlayer.getState().playing).toBe(false);
    expect(playStream).not.toHaveBeenCalled();
  });

  it("does nothing when the song at the blend index changed", () => {
    usePlayer.setState({ queue: [0, 1, 2].map(track), index: 0, playing: false });
    finishBlend({ id: "t9", title: "Track 9", index: 2 }, end);
    expect(usePlayer.getState().index).toBe(0);
    expect(usePlayer.getState().playing).toBe(false);
  });
});

describe("skipping after playback failures", () => {
  it("one failure skips to the next song", () => {
    skipFailedTrack();
    expect(usePlayer.getState().index).toBe(1);
    expect(lastLoaded()).toBe("t1");
  });

  it("four failures in a row stop skipping", () => {
    skipFailedTrack();
    skipFailedTrack();
    skipFailedTrack();
    expect(usePlayer.getState().index).toBe(3);
    skipFailedTrack();
    expect(usePlayer.getState().index).toBe(3);
  });

  it("a manual next resets the failure run", () => {
    skipFailedTrack();
    skipFailedTrack();
    skipFailedTrack();
    usePlayer.getState().next(true);
    expect(usePlayer.getState().index).toBe(4);
    skipFailedTrack();
    expect(usePlayer.getState().index).toBe(5);
  });
});
