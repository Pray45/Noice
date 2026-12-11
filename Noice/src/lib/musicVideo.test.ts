import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Track } from "../types";

const { execute, getBasicInfo, fetch, registerStreamUrl } = vi.hoisted(() => ({
  execute: vi.fn<(path: string, body: { videoId?: string; query?: string }) => Promise<{
    success: boolean;
    data: unknown;
  }>>(),
  getBasicInfo: vi.fn(),
  fetch: vi.fn(),
  registerStreamUrl: vi.fn(),
}));

vi.mock("./innertube", async (importOriginal) => ({
  ...await importOriginal<typeof import("./innertube")>(),
  getSearchSession: async () => ({ innertube: { actions: { execute } } }),
  getSession: async () => ({
    innertube: { getBasicInfo, session: {} },
    context: { poToken: null },
  }),
}));
vi.mock("./ytFetch", () => ({ ytFetch: fetch }));
vi.mock("./bridge", () => ({ registerStreamUrl, streamProxyPort: async () => 8080 }));

const song: Track = { id: "audio123456", title: "City Lights", artist: "The Keys, Sol", duration: 200, thumb: null };
const videoId = "video123456";
const official = "MUSIC_VIDEO_TYPE_OMV";
const upstream = "https://test.googlevideo.com/videoplayback";
const video = { videoId, url: `http://127.0.0.1:8080/?id=${videoId}%23music-video` };

function endpoint(id: string, type = official) {
  return {
    watchEndpoint: {
      videoId: id,
      watchEndpointMusicSupportedConfigs: { watchEndpointMusicConfig: { musicVideoType: type } },
    },
  };
}

function linkedVideo(id = song.id) {
  return {
    playlistPanelVideoWrapperRenderer: {
      primaryRenderer: { playlistPanelVideoRenderer: { videoId: id } },
      counterpart: [{
        counterpartRenderer: {
          playlistPanelVideoRenderer: { videoId, navigationEndpoint: endpoint(videoId) },
        },
      }],
    },
  };
}

function hit(id: string, title: string, artist: string, duration: string, type = official) {
  return {
    musicResponsiveListItemRenderer: {
      playlistItemData: { videoId: id },
      navigationEndpoint: endpoint(id, type),
      flexColumns: [title, artist].map((value) => ({
        musicResponsiveListItemFlexColumnRenderer: { text: { simpleText: value } },
      })),
      fixedColumns: [{
        musicResponsiveListItemFixedColumnRenderer: { text: { simpleText: duration } },
      }],
    },
  };
}

function format(height: number, hasAudio = false, mime = "video/mp4") {
  return {
    url: `${upstream}?height=${height}&audio=${hasAudio}`,
    height,
    has_audio: hasAudio,
    has_video: true,
    mime_type: mime,
  };
}

let lib: typeof import("./musicVideo");

beforeEach(async () => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockImplementation(
    (mime) => mime === "video/mp4" ? "probably" : "",
  );
  execute.mockResolvedValue({ success: true, data: {} });
  getBasicInfo.mockResolvedValue({ streaming_data: { formats: [format(360, true)] } });
  fetch.mockImplementation(async () => new Response(new Uint8Array([1]), { status: 206 }));
  lib = await import("./musicVideo");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("findMusicVideo", () => {
  it("uses the song's linked OMV, shares concurrent lookups, and caches the playable URL", async () => {
    execute.mockResolvedValueOnce({ success: true, data: linkedVideo() });
    getBasicInfo.mockResolvedValueOnce({
      streaming_data: {
        adaptive_formats: [format(1080), format(720, false, "video/webm"), format(720)],
        formats: [format(720, true)],
      },
    });

    await expect(Promise.all([lib.findMusicVideo(song), lib.findMusicVideo(song)])).resolves.toEqual([video, video]);
    await expect(lib.findMusicVideo({ ...song })).resolves.toEqual(video);
    expect(execute.mock.calls.map(([path]) => path)).toEqual(["/next"]);
    expect(getBasicInfo).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(registerStreamUrl).toHaveBeenCalledWith(`${videoId}#music-video`, format(720).url);
  });

  it("requires an official video, an exact title and artist match, and allows official-video extensions", async () => {
    execute.mockResolvedValueOnce({ success: true, data: linkedVideo("other123456") });
    execute.mockResolvedValueOnce({
      success: true,
      data: [
        hit("upload12345", "City Lights", song.artist, "3:20", "MUSIC_VIDEO_TYPE_UGC"),
        hit("cover123456", "City Lights", "The Keys Tribute, Sol", "3:20"),
        hit("live1234567", "City Lights Live", song.artist, "3:20"),
        hit("solo1234567", "City Lights", "The Keys", "3:20"),
        hit("long1234567", "City Lights", song.artist, "6:00"),
        hit(videoId, "City Lights (Official Music Video)", "Sol & The Keys", "3:35"),
      ],
    });

    await expect(lib.findMusicVideo(song)).resolves.toEqual(video);
    expect(execute).toHaveBeenLastCalledWith("/search", expect.objectContaining({
      query: "City Lights The Keys, Sol official video",
      client: "YTMUSIC",
    }));
    expect(getBasicInfo).toHaveBeenCalledExactlyOnceWith(videoId, expect.objectContaining({ client: expect.any(String) }));
    expect(registerStreamUrl).toHaveBeenCalledWith(`${videoId}#music-video`, format(360, true).url);
  });

  it("uses the song's queue duration when the track lacks one", async () => {
    execute.mockResolvedValueOnce({
      success: true,
      data: { playlistPanelVideoRenderer: { videoId: song.id, lengthText: { simpleText: "3:20" } } },
    });
    execute.mockResolvedValueOnce({
      success: true,
      data: [hit(videoId, song.title, song.artist, "3:20")],
    });
    await expect(lib.findMusicVideo({ ...song, duration: undefined })).resolves.toEqual(video);
  });

  it("caches a miss and skips non-YouTube tracks", async () => {
    await expect(lib.findMusicVideo({ ...song, id: "local:audio" })).resolves.toBeNull();
    expect(execute).not.toHaveBeenCalled();
    await expect(lib.findMusicVideo(song)).resolves.toBeNull();
    await expect(lib.findMusicVideo(song)).resolves.toBeNull();
    expect(execute.mock.calls.map(([path]) => path)).toEqual(["/next", "/search"]);
    expect(getBasicInfo).not.toHaveBeenCalled();
  });

  it("can retry a failed search", async () => {
    execute.mockResolvedValueOnce({ success: true, data: {} });
    execute.mockRejectedValueOnce(new Error("Network unavailable"));
    await expect(lib.findMusicVideo(song)).resolves.toBeNull();
    execute.mockResolvedValueOnce({ success: true, data: linkedVideo() });
    await expect(lib.findMusicVideo(song)).resolves.toEqual(video);
  });

  it("refreshes a stream before the signed upstream URL expires", async () => {
    const now = 1_800_000_000_000;
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    const rendition = format(720);
    execute.mockResolvedValue({ success: true, data: linkedVideo() });
    getBasicInfo.mockResolvedValueOnce({
      streaming_data: { formats: [{ ...rendition, url: `${rendition.url}&expire=${now / 1000 + 600}` }] },
    });

    await expect(lib.findMusicVideo(song)).resolves.toEqual(video);
    clock.mockReturnValue(now + 299_000);
    await expect(lib.findMusicVideo(song)).resolves.toEqual(video);
    expect(getBasicInfo).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(now + 300_000);
    await expect(lib.findMusicVideo(song)).resolves.toEqual(video);
    expect(getBasicInfo).toHaveBeenCalledTimes(2);
  });
});

it("only looks up enabled tracks and stops stale work when the track changes", async () => {
  const nextTrack = { ...song, id: "other123456" };
  let completeFirst!: (response: { success: boolean; data: unknown }) => void;
  execute.mockImplementationOnce(() => new Promise((resolve) => { completeFirst = resolve; }));
  execute.mockResolvedValueOnce({ success: true, data: linkedVideo(nextTrack.id) });

  const { result, rerender } = renderHook(
    ({ track, enabled }) => lib.useMusicVideo(track, enabled),
    { initialProps: { track: song, enabled: false } },
  );
  expect(execute).not.toHaveBeenCalled();
  rerender({ track: song, enabled: true });
  await waitFor(() => expect(execute).toHaveBeenCalledTimes(1));
  rerender({ track: { ...song }, enabled: true });
  expect(execute).toHaveBeenCalledTimes(1);

  rerender({ track: nextTrack, enabled: true });
  await waitFor(() => expect(result.current).toEqual(video));
  await act(async () => completeFirst({ success: true, data: linkedVideo() }));
  expect(getBasicInfo).toHaveBeenCalledTimes(1);
  expect(result.current).toEqual(video);
  rerender({ track: nextTrack, enabled: false });
  expect(result.current).toBeNull();
});
