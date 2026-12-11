import { ytFetch } from "./ytFetch";
import { audio } from "./audio";
import { useSettings } from "../stores/settings";
import type { Track } from "../types";

type PlayerState = { queue: Track[]; index: number; seek: (seconds: number) => void };
type PlayerStore = {
  getState: () => PlayerState;
  subscribe: (listener: (state: PlayerState, previous: PlayerState) => void) => () => void;
};

export type SponsorSegment = { start: number; end: number };

const categories = ["sponsor", "intro", "outro", "selfpromo", "interaction", "music_offtopic"];
const cache = new Map<string, SponsorSegment[]>();
const inFlight = new Map<string, Promise<SponsorSegment[]>>();
const skipped = new Map<string, Set<number>>();

function enabled(): boolean {
  return useSettings.getState().sponsorBlock;
}

function segmentsOf(value: unknown): SponsorSegment[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const segment = (item as { segment?: unknown }).segment;
    if (!Array.isArray(segment) || segment.length < 2) return [];
    const start = Number(segment[0]);
    const end = Number(segment[1]);
    return Number.isFinite(start) && Number.isFinite(end) && end > start ? [{ start, end }] : [];
  });
}

export async function fetchSponsorSegments(videoId: string): Promise<SponsorSegment[]> {
  const cached = cache.get(videoId);
  if (cached) return cached;
  const running = inFlight.get(videoId);
  if (running) return running;
  const url = new URL("https://sponsor.ajay.app/api/skipSegments");
  url.searchParams.set("videoID", videoId);
  url.searchParams.set("categories", JSON.stringify(categories));
  const request = ytFetch(url.href)
    .then(async (response) => {
      if (response.status === 404) return [];
      if (!response.ok) throw new Error(`SponsorBlock request failed: ${response.status}`);
      return segmentsOf(await response.json());
    })
    .catch(() => [])
    .then((segments) => {
      cache.set(videoId, segments);
      return segments;
    })
    .finally(() => inFlight.delete(videoId));
  inFlight.set(videoId, request);
  return request;
}

export function clearSponsorBlockCache(): void {
  cache.clear();
  inFlight.clear();
  skipped.clear();
}

function videoIdOf(trackId: string): string | null {
  return /^[A-Za-z0-9_-]{11}$/.test(trackId) ? trackId : null;
}

function trackOf(player: PlayerStore): Track | null {
  return player.getState().queue[player.getState().index] ?? null;
}

async function prepare(trackId: string): Promise<void> {
  const videoId = videoIdOf(trackId);
  if (!videoId || !enabled()) return;
  await fetchSponsorSegments(videoId);
}

function check(player: PlayerStore): void {
  if (!enabled()) return;
  const track = trackOf(player);
  const videoId = track ? videoIdOf(track.id) : null;
  if (!videoId) return;
  const segments = cache.get(videoId);
  if (!segments) {
    void prepare(videoId);
    return;
  }
  const position = audio.currentTime;
  const done = skipped.get(videoId) ?? new Set<number>();
  const index = segments.findIndex((segment, i) => !done.has(i) && position >= segment.start && position < segment.end);
  if (index < 0) return;
  done.add(index);
  skipped.set(videoId, done);
  player.getState().seek(segments[index].end);
}

let started = false;
export function startSponsorBlock(player: PlayerStore): () => void {
  if (started) return () => undefined;
  started = true;
  const unsubscribe = player.subscribe((state, previous) => {
    const track = state.queue[state.index];
    const previousTrack = previous.queue[previous.index];
    if (track?.id !== previousTrack?.id && track) {
      skipped.delete(track.id);
      void prepare(track.id);
    }
  });
  const listener = () => check(player);
  const resetCurrent = () => {
    const track = trackOf(player);
    if (track) skipped.delete(track.id);
  };
  audio.addEventListener("timeupdate", listener);
  audio.addEventListener("play", resetCurrent);
  return () => {
    unsubscribe();
    audio.removeEventListener("timeupdate", listener);
    audio.removeEventListener("play", resetCurrent);
    started = false;
  };
}
