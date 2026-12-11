import { beforeEach, describe, expect, it, vi } from "vitest";

const { audio, playStream, play, pause, seekTo, setVolume, setMuted } = vi.hoisted(() => ({
  audio: new Audio(),
  playStream: vi.fn(() => Promise.resolve()),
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

import { usePlayer } from "./player";
import type { Track } from "../types";

const track = (id: string): Track => ({ id, title: `Track ${id}`, artist: "Artist", thumb: null });
const initial = usePlayer.getState();
const ids = () => usePlayer.getState().queue.map((item) => item.id);

beforeEach(() => {
  usePlayer.setState(initial, true);
});

describe("moveUpcoming while shuffle is on", () => {
  it("keeps the moved song after its new neighbour when shuffle is turned off", () => {
    usePlayer.setState({
      queue: ["t0", "t1", "t3", "t2", "t4"].map(track),
      index: 1,
      shuffle: true,
      unshuffled: ["t1", "t2", "t3", "t4", "t0"],
    });
    usePlayer.getState().moveUpcoming(4, 2);
    expect(ids()).toEqual(["t0", "t1", "t4", "t3", "t2"]);

    usePlayer.getState().toggleShuffle();
    expect(usePlayer.getState().shuffle).toBe(false);
    expect(ids()[2]).toBe("t4");
    expect(ids()[1]).toBe("t1");
  });
});
