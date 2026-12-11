import type { Track } from "../types";
import { getSearchSession, MARKET } from "./innertube";
import { cleanMusicVideoTitle, matchesMusicVideo } from "./musicVideoMatch";
import { parseSearchPage, SEARCH_FILTER_PARAMS } from "./searchParse";

const cache = new Map<string, string | null>();
const inFlight = new Map<string, Promise<string | null>>();

function validId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{11}$/.test(value);
}

async function lookup(track: Track): Promise<string | null> {
  if (track.episode || !validId(track.id)) return null;
  const { innertube } = await getSearchSession(MARKET);
  const search = await innertube.actions.execute("/search", {
    query: `${cleanMusicVideoTitle(track.title)} ${track.artist.trim()}`,
    params: SEARCH_FILTER_PARAMS.songs,
    client: "YTMUSIC",
  });
  if (search.success === false) return null;
  const duration = track.duration ?? 0;
  const low = duration > 0 ? Math.max(0, duration - 150) : 0;
  const high = duration > 0 ? duration + 150 : Number.POSITIVE_INFINITY;
  const match = parseSearchPage(search.data, false).rows.find((row) => row.kind === "track"
    && row.track.id !== track.id
    && matchesMusicVideo(track, row.track, low, high));
  return match?.kind === "track" ? match.track.id : null;
}

const LOOKUP_LIMIT_MS = 2500;

export function mayHaveAlbumAudio(track: Track): boolean {
  return typeof track.thumb === "string" && /(^|\/\/)i\d?\.ytimg\.com\/vi/.test(track.thumb);
}

function withinLimit(request: Promise<string | null>): Promise<string | null> {
  return Promise.race([
    request,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), LOOKUP_LIMIT_MS)),
  ]);
}

export function findAlbumAudio(track: Track): Promise<string | null> {
  if (!mayHaveAlbumAudio(track)) return Promise.resolve(null);
  const cached = cache.get(track.id);
  if (cached !== undefined) return Promise.resolve(cached);
  const running = inFlight.get(track.id);
  if (running) return withinLimit(running);
  const request = lookup(track).catch(() => null).then((id) => {
    cache.set(track.id, id);
    return id;
  }).finally(() => inFlight.delete(track.id));
  inFlight.set(track.id, request);
  return withinLimit(request);
}

export function clearAlbumAudioCache(): void {
  cache.clear();
  inFlight.clear();
}
