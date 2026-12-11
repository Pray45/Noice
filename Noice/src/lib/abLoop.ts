import { t } from "./i18n";
import { create } from "zustand";
import { currentTrack, usePlayer } from "../stores/player";

export type AbLoop = {
  start: number | null;
  end: number | null;
};

type AbLoopState = AbLoop & {
  trackId: string | null;
  setStart: (now: number) => void;
  setEnd: (now: number) => void;
  clear: () => void;
};

const currentTrackId = () => currentTrack(usePlayer.getState())?.id ?? null;

export const useAbLoop = create<AbLoopState>((set, get) => ({
  trackId: currentTrackId(),
  start: null,
  end: null,
  setStart: (now) => {
    if (!Number.isFinite(now) || now < 0) return;
    set({ trackId: currentTrackId(), start: now, end: null });
  },
  setEnd: (now) => {
    if (!Number.isFinite(now) || now < 0) return;
    const start = get().start;
    if (start === null) {
      set({ trackId: currentTrackId(), start: now, end: null });
      return;
    }
    if (now > start + 1) {
      set({ trackId: currentTrackId(), end: now });
      return;
    }
    if (now < start - 1) {
      set({ trackId: currentTrackId(), start: now, end: start });
    }
  },
  clear: () => set({ start: null, end: null }),
}));

export function loopPosition(position: number, loop: AbLoop): number | null {
  if (loop.start === null || loop.end === null || loop.end <= loop.start + 1) return null;
  return position >= loop.end ? loop.start : null;
}

export function loopAfterTrackChange(previousTrackId: string | null, nextTrackId: string | null, loop: AbLoop): AbLoop {
  return previousTrackId === nextTrackId ? loop : { start: null, end: null };
}

let lastTrackId = currentTrackId();
let loopSeekPending = false;

function enforceLoop(): void {
  const state = usePlayer.getState();
  const trackId = currentTrack(state)?.id ?? null;
  if (trackId !== lastTrackId) {
    const previousTrackId = lastTrackId;
    lastTrackId = trackId;
    loopSeekPending = false;
    useAbLoop.setState({ ...loopAfterTrackChange(previousTrackId, trackId, useAbLoop.getState()), trackId });
  }

  const destination = loopPosition(state.position, useAbLoop.getState());
  if (destination === null) {
    loopSeekPending = false;
    return;
  }
  if (!loopSeekPending) {
    loopSeekPending = true;
    state.seek(destination);
  }
}

usePlayer.subscribe(enforceLoop);
if (typeof window !== "undefined") window.setInterval(enforceLoop, 250);

export function loopButtonLabel(loop: AbLoop): string {
  if (loop.start !== null && loop.end !== null) return t("loop.clear");
  if (loop.start !== null) return t("loop.end");
  return t("loop.start");
}
