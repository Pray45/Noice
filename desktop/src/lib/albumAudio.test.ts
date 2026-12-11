import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Track } from "../types";

const execute = vi.fn();
const parseSearchPage = vi.fn();
vi.mock("./innertube", async () => {
  const actual = await vi.importActual<typeof import("./innertube")>("./innertube");
  return { ...actual, getSearchSession: vi.fn(async () => ({ innertube: { actions: { execute } } })) };
});
vi.mock("./searchParse", async () => ({
  SEARCH_FILTER_PARAMS: { songs: "songs" },
  parseSearchPage,
}));

const track: Track = { id: "abcdefghijk", title: "Song", artist: "Artist", thumb: "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg" };
const song = (id: string, title: string, artist = "Artist", duration = 200) => ({ kind: "track", track: { ...track, id, title, artist, duration, isVideo: false } });

describe("album audio lookup", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    execute.mockResolvedValue({ success: true, data: {} });
    (await import("./albumAudio")).clearAlbumAudioCache();
  });

  it("finds the album song by cleaned title and artist", async () => {
    parseSearchPage.mockReturnValue({ rows: [song("mnopqrstuvw", "Song")], continuation: null });
    const { findAlbumAudio } = await import("./albumAudio");
    await expect(findAlbumAudio({ ...track, title: "Song (Official Music Video)", duration: 260 })).resolves.toBe("mnopqrstuvw");
    expect(execute).toHaveBeenCalledWith("/search", expect.objectContaining({ query: "song Artist" }));
  });

  it("returns null when no song matches the title and artist", async () => {
    parseSearchPage.mockReturnValue({ rows: [song("mnopqrstuvw", "Other Song"), song("nopqrstuvwx", "Song", "Someone Else")], continuation: null });
    const { findAlbumAudio } = await import("./albumAudio");
    await expect(findAlbumAudio(track)).resolves.toBeNull();
  });

  it("never returns the source video itself", async () => {
    parseSearchPage.mockReturnValue({ rows: [song(track.id, "Song")], continuation: null });
    const { findAlbumAudio } = await import("./albumAudio");
    await expect(findAlbumAudio(track)).resolves.toBeNull();
  });

  it("does not look up songs that are not music videos", async () => {
    const { findAlbumAudio } = await import("./albumAudio");
    await expect(findAlbumAudio({ ...track, thumb: "https://lh3.googleusercontent.com/cover=w120" })).resolves.toBeNull();
    expect(execute).not.toHaveBeenCalled();
  });
});
