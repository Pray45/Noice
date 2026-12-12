import {
  listenPlayerEvent,
  playerGetState,
  playerPause,
  playerPlay,
  playerReplaceUpcoming,
  playerSeek,
  playerSetEq,
  playerSetQueue,
  playerSetRepeat,
  playerSetSpeed,
  playerSetUrl,
  localLibraryTrackPath,
  playerSetVolume,
  streamProxyPort,
} from "./bridge";
import {
  expiryOf,
  IDLE_SNAPSHOT,
  mediaEventsFor,
  queueItemFor,
  type MediaEvent,
  type PlayerQueueItem,
  type PlayerSnapshot,
  type PlayMeta,
} from "./androidPlayback";
import { MEDIA_USER_AGENT, resolveStream } from "./resolveStream";
import { addonStreamFor } from "./addons/resolve";
import { isJioSaavnId } from "./jiosaavn";
import { useUI } from "../stores/ui";
import { currentStreamBitrate } from "./streamingQuality";
import { fileDetails, streamDetails } from "./streamStats";
import { useNowStream } from "../stores/nowStream";
import { playFailedMessage } from "./playFailed";
import { traceMark } from "./streamTrace";
import { isNetworkId } from "./localLibrary";

type StreamNeeded = { id: string; reason: string };
type PlayerFailure = { id: string; code: string; message: string; recoverable: boolean };
type PlayerAction = { action: string };
type PlayerFocus = { state: "lost" | "gained" };
type TrackChanged = { index: number; id: string; reason: string };
type BrowsePick = {
  index: number;
  items: { id: string; title: string; artist: string; album: string | null; artworkUrl: string | null; durationMs: number }[];
};

let last: PlayerSnapshot = IDLE_SNAPSHOT;
let currentTitle = "";
let currentMeta: PlayMeta = {};
let playGeneration = 0;
let currentId: string | null = null;
let wantsPlayback = false;
let emit: ((type: MediaEvent | "ended") => void) | null = null;
const REFRESH_LIMIT = 3;
const REFRESH_WINDOW_MS = 60_000;
const NATIVE_LOOKAHEAD = 8;
let refreshTimes: number[] = [];
let upcomingSyncSeq = 0;
let lastSyncedUpcomingSig = "";
let queueSubAttached = false;

type UpcomingTrackInput = {
  id: string;
  title: string;
  artist?: string;
  thumb?: string | null;
  duration?: number;
};

async function buildUpcomingQueueItem(track: UpcomingTrackInput): Promise<PlayerQueueItem | null> {
  const meta: PlayMeta = {
    artist: track.artist,
    artworkUrl: track.thumb ?? undefined,
    durationMs: Math.round((track.duration ?? 0) * 1000),
  };
  if (track.id.startsWith("local:")) {
    const contentUri = await localLibraryTrackPath(track.id);
    if (!contentUri) return null;
    const artworkData = await embeddedArt(meta.artworkUrl);
    return { ...queueItemFor(track.id, track.title, "", {}, 0, meta), expiresAtEpochMs: null, contentUri, artworkData };
  }
  if (isNetworkId(track.id)) {
    const port = await streamProxyPort();
    const url = `http://127.0.0.1:${port}/?id=${encodeURIComponent(track.id)}`;
    const artworkData = await embeddedArt(meta.artworkUrl);
    return { ...queueItemFor(track.id, track.title, url, {}, 0, meta), expiresAtEpochMs: null, artworkData };
  }
  const maxKbps = currentStreamBitrate();
  const addon = await addonStreamFor(track.id, maxKbps === undefined);
  const stream =
    addon?.stream ?? (maxKbps === undefined ? await resolveStream(track.id, false) : await resolveStream(track.id, false, maxKbps));
  return queueItemFor(track.id, track.title, stream.url, headers(), expiryOf(stream.url, Date.now()), meta);
}

function upcomingForSync(
  queue: UpcomingTrackInput[],
  index: number,
  repeat: "off" | "all" | "one" | undefined,
): UpcomingTrackInput[] {
  const tail = queue.slice(index + 1);
  const combined = repeat === "all" && queue.length > 1 ? [...tail, ...queue.slice(0, index)] : tail;
  return combined.slice(0, NATIVE_LOOKAHEAD);
}

async function syncUpcomingQueue(generation: number): Promise<void> {
  if (typeof playerReplaceUpcoming !== "function") return;
  const seq = ++upcomingSyncSeq;
  const { usePlayer, currentTrack } = await import("../stores/player");
  if (seq !== upcomingSyncSeq || generation !== playGeneration) return;
  const state = usePlayer.getState();
  const active = currentTrack(state);
  if (!active || active.id !== currentId) return;
  const repeat = state.repeat ?? "off";
  if (typeof playerSetRepeat === "function") {
    const nativeRepeat = repeat === "one" ? "one" : repeat === "all" && state.queue.length <= 1 ? "all" : "off";
    void playerSetRepeat(nativeRepeat).catch(report("repeat"));
  }
  const upcoming = upcomingForSync(state.queue, state.index, repeat);
  const sig = `${active.id}|${upcoming.map((item) => item.id).join(",")}`;
  if (upcoming.length === 0) {
    if (lastSyncedUpcomingSig && lastSyncedUpcomingSig !== sig) {
      lastSyncedUpcomingSig = sig;
      await playerReplaceUpcoming([]).catch(report("upcoming"));
    }
    return;
  }
  if (sig === lastSyncedUpcomingSig) return;
  const resolved: PlayerQueueItem[] = [];
  for (const track of upcoming) {
    if (seq !== upcomingSyncSeq || generation !== playGeneration) return;
    try {
      const item = await buildUpcomingQueueItem(track);
      if (seq !== upcomingSyncSeq || generation !== playGeneration) return;
      if (!item) continue;
      resolved.push(item);
      await playerReplaceUpcoming(resolved);
    } catch (error) {
      console.warn(`[noice] android upcoming prefetch failed for ${track.id}: ${describeError(error)}`);
    }
  }
  if (seq === upcomingSyncSeq && generation === playGeneration) {
    lastSyncedUpcomingSig = sig;
  }
}

function scheduleUpcomingSync(generation = playGeneration): void {
  void syncUpcomingQueue(generation).catch(report("upcoming"));
}

function headers(): Record<string, string> {
  return { "User-Agent": MEDIA_USER_AGENT };
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error) ?? String(error);
  } catch {
    return String(error);
  }
}

function report(action: string): (error: unknown) => void {
  return (error) => console.warn(`[noice] android ${action} failed: ${describeError(error)}`);
}

const WEBVIEW_ART = /^http:\/\/(localart|netmusic)\.localhost\//;
const MAX_EMBEDDED_ART_BYTES = 2 * 1024 * 1024;

async function embeddedArt(url: string | undefined): Promise<string | undefined> {
  if (!url || !WEBVIEW_ART.test(url)) return undefined;
  try {
    const response = await fetch(url);
    if (!response.ok) return undefined;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_EMBEDDED_ART_BYTES) return undefined;
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  } catch {
    return undefined;
  }
}

export async function androidPlayStream(id: string, title: string, fromSeconds = 0, meta: PlayMeta = {}): Promise<void> {
  const generation = ++playGeneration;
  currentId = id;
  wantsPlayback = true;
  currentTitle = title;
  currentMeta = meta;
  refreshTimes = [];
  lastSyncedUpcomingSig = "";
  const positionMs = Number.isFinite(fromSeconds) ? Math.max(0, Math.round(fromSeconds * 1000)) : 0;
  if (id.startsWith("local:")) {
    const contentUri = await localLibraryTrackPath(id);
    if (generation !== playGeneration) return;
    if (!contentUri) throw new Error("Local track is not in the library");
    useNowStream.getState().publish(id, fileDetails(contentUri, "Local file"));
    const artworkData = await embeddedArt(meta.artworkUrl);
    const item = { ...queueItemFor(id, title, "", {}, 0, meta), expiresAtEpochMs: null, contentUri, artworkData };
    await playerSetQueue([item], 0, positionMs);
    if (generation === playGeneration && wantsPlayback) await playerPlay();
    if (generation === playGeneration) scheduleUpcomingSync(generation);
    return;
  }
  if (isNetworkId(id)) {
    const port = await streamProxyPort();
    if (generation !== playGeneration) return;
    const url = `http://127.0.0.1:${port}/?id=${encodeURIComponent(id)}`;
    useNowStream.getState().publish(id, fileDetails(url, "Network folder"));
    const artworkData = await embeddedArt(meta.artworkUrl);
    await playerSetQueue([{ ...queueItemFor(id, title, url, {}, 0, meta), expiresAtEpochMs: null, artworkData }], 0, positionMs);
    if (generation === playGeneration && wantsPlayback) await playerPlay();
    if (generation === playGeneration) scheduleUpcomingSync(generation);
    return;
  }
  const maxKbps = currentStreamBitrate();
  const addon = await addonStreamFor(id, maxKbps === undefined);
  const stream =
    addon?.stream ?? (maxKbps === undefined ? await resolveStream(id, false) : await resolveStream(id, false, maxKbps));
  if (generation !== playGeneration) return;
  useNowStream.getState().publish(id, streamDetails(stream, addon?.label ?? (isJioSaavnId(id) ? "JioSaavn" : "Stream")));
  const item = queueItemFor(id, title, stream.url, headers(), expiryOf(stream.url, Date.now()), meta);
  await playerSetQueue([item], 0, positionMs);
  traceMark("player queued");
  if (generation === playGeneration && wantsPlayback) await playerPlay();
  if (generation === playGeneration) scheduleUpcomingSync(generation);
}

export function adoptNativeItem(id: string, title: string): void {
  ++playGeneration;
  currentId = id;
  currentTitle = title;
  currentMeta = {};
  refreshTimes = [];
}

export async function androidPlay(): Promise<void> {
  wantsPlayback = true;
  try {
    const state = await playerGetState();
    if (state.id !== null && (currentId === null || state.id === currentId)) {
      await playerPlay();
      return;
    }
    const { currentTrack, usePlayer } = await import("../stores/player");
    const store = usePlayer.getState();
    const track = currentTrack(store);
    const id = currentId ?? track?.id;
    if (id === undefined) return;
    const fresh = id === currentId;
    const from = fresh && last.positionMs > 0 ? last.positionMs / 1000 : store.position;
    await androidPlayStream(id, fresh ? currentTitle : (track?.title ?? ""), from, fresh ? currentMeta : {});
  } catch (error) {
    report("play")(error);
    emit?.("pause");
    useUI.getState().toast(playFailedMessage(currentTitle), "error");
  }
}

export function androidPause(): void {
  wantsPlayback = false;
  playerPause().catch(report("pause"));
}

export function androidSeek(seconds: number): void {
  playerSeek(Math.round(seconds * 1000)).catch(report("seek"));
}

export function androidSetVolume(value: number): void {
  playerSetVolume(value).catch(report("volume"));
}

export function androidSetSpeed(rate: number): void {
  playerSetSpeed(rate).catch(report("speed"));
}

export function androidSetEq(enabled: boolean, gains: readonly number[]): void {
  playerSetEq(enabled, gains).catch(report("eq"));
}

export function androidPosition(): number {
  return last.positionMs / 1000;
}

export function androidDuration(): number {
  return last.durationMs / 1000;
}

export function androidRate(): number {
  return last.speed;
}

async function refreshUrl(id: string): Promise<void> {
  if (id !== currentId) return;
  const now = Date.now();
  refreshTimes = refreshTimes.filter((time) => now - time < REFRESH_WINDOW_MS);
  if (refreshTimes.length >= REFRESH_LIMIT) {
    androidPause();
    emit?.("pause");
    useUI.getState().toast(playFailedMessage(currentTitle), "error");
    return;
  }
  refreshTimes.push(now);
  const generation = playGeneration;
  try {
    const maxKbps = currentStreamBitrate();
    const addon = await addonStreamFor(id, maxKbps === undefined);
    const stream =
      addon?.stream ?? (maxKbps === undefined ? await resolveStream(id, true) : await resolveStream(id, true, maxKbps));
    if (generation !== playGeneration) return;
    await playerSetUrl(id, stream.url, headers(), expiryOf(stream.url, Date.now()));
  } catch (error) {
    if (generation !== playGeneration) return;
    console.warn(`[noice] stream refresh failed: ${String(error)}`);
    useUI.getState().toast(playFailedMessage(currentTitle), "error");
  }
}

function subscribe<T>(event: string, onEvent: (payload: T) => void): void {
  listenPlayerEvent<T>(event, onEvent).catch(report(`listen to ${event}`));
}

function applySnapshot(next: PlayerSnapshot): void {
  const unrequested = next.playing && !wantsPlayback;
  if (unrequested) playerPause().catch(report("pause"));
  const reported = unrequested ? { ...next, playing: false } : next;
  const before = last;
  last = reported;
  if (reported.playing) refreshTimes = [];
  if (reported.id !== null && reported.id !== currentId && currentId !== null) {
    void syncNativeTrack({ index: reported.index, id: reported.id, reason: "sync" }).catch(report("track sync"));
  }
  for (const type of mediaEventsFor(before, reported)) emit?.(type);
}

async function syncNativeState(): Promise<void> {
  let next: PlayerSnapshot;
  try {
    next = await playerGetState();
  } catch (error) {
    report("sync")(error);
    next = IDLE_SNAPSHOT;
  }
  applySnapshot(next);
}

async function setCurrentLiked(liked: boolean): Promise<void> {
  const [{ currentTrack, usePlayer }, { useLibrary }] = await Promise.all([
    import("../stores/player"),
    import("../stores/library"),
  ]);
  const track = currentTrack(usePlayer.getState());
  if (!track) return;
  const library = useLibrary.getState();
  if (library.liked.some((item) => item.id === track.id) === liked) return;
  library.toggleLike(track);
}

export async function playBrowsePick(pick: BrowsePick): Promise<void> {
  const tracks = pick.items.map((item) => ({
    id: item.id,
    title: item.title,
    artist: item.artist,
    thumb: item.artworkUrl,
    album: item.album,
    duration: item.durationMs / 1000,
  }));
  if (tracks.length === 0) return;
  const { usePlayer } = await import("../stores/player");
  usePlayer.getState().playQueue(tracks, pick.index);
}

export async function syncNativeTrack(event: TrackChanged): Promise<void> {
  const { currentTrack, usePlayer, adoptNativeTrack } = await import("../stores/player");
  const state = usePlayer.getState();
  if (currentTrack(state)?.id === event.id) return;
  let at = state.queue.findIndex((track, idx) => idx >= state.index && track.id === event.id);
  if (at < 0) at = state.queue.findIndex((track) => track.id === event.id);
  if (at < 0) return;
  const track = state.queue[at];
  if (track) {
    currentId = track.id;
    currentTitle = track.title;
    currentMeta = {
      artist: track.artist,
      durationMs: Math.round((track.duration ?? 0) * 1000),
      artworkUrl: track.thumb ?? undefined,
    };
    refreshTimes = [];
    lastSyncedUpcomingSig = "";
  }
  adoptNativeTrack(at);
  scheduleUpcomingSync();
}

async function handlePlayerAction(action: string): Promise<void> {
  if (action === "play") {
    wantsPlayback = true;
    return;
  }
  if (action === "like" || action === "unlike") return setCurrentLiked(action === "like");
  if (action !== "next" && action !== "previous") return;
  const { usePlayer } = await import("../stores/player");
  if (action === "next") usePlayer.getState().next(true);
  else usePlayer.getState().prevTrack();
}

export function startAndroidEngine(dispatch: (type: MediaEvent | "ended") => void): void {
  emit = dispatch;
  playerGetState().then((state) => {
    if (state.playing) wantsPlayback = true;
    applySnapshot(state);
  }, report("sync"));
  subscribe<PlayerSnapshot>("player-state", applySnapshot);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNativeState();
  });
  subscribe<unknown>("player-ended", () => dispatch("ended"));
  subscribe<PlayerAction>("player-action", (event) => void handlePlayerAction(event.action).catch(report("player action")));
  subscribe<BrowsePick>("player-browse-pick", (event) => void playBrowsePick(event));
  subscribe<TrackChanged>("player-track-changed", (event) => {
    syncNativeTrack(event).catch(report("track sync"));
  });
  subscribe<PlayerFocus>("player-focus", (event) => {
    wantsPlayback = event.state === "gained";
  });
  subscribe<StreamNeeded>("player-stream-needed", (event) => {
    void refreshUrl(event.id);
  });
  subscribe<PlayerFailure>("player-error", (event) => {
    console.warn(`[noice] player error ${event.code}: ${event.message}`);
    useUI.getState().toast(playFailedMessage(currentTitle), "error");
  });
  if (!queueSubAttached) {
    queueSubAttached = true;
    void import("../stores/player").then(({ usePlayer }) => {
      if (typeof usePlayer.subscribe !== "function") return;
      usePlayer.subscribe((state, prev) => {
        if (state.queue !== prev.queue || state.repeat !== prev.repeat) {
          lastSyncedUpcomingSig = "";
          if (currentId !== null) scheduleUpcomingSync();
        }
      });
    });
  }
}
