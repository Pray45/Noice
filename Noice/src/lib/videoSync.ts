export const VIDEO_DRIFT_TOLERANCE_S = 0.25;

export type VideoSyncAction =
  | { type: "none" }
  | { type: "seek"; time: number }
  | { type: "play" }
  | { type: "pause" };

export function syncVideo(
  audioTime: number,
  videoTime: number,
  playing: boolean,
  tolerance = VIDEO_DRIFT_TOLERANCE_S,
): VideoSyncAction {
  if (!Number.isFinite(audioTime) || !Number.isFinite(videoTime)) return { type: "none" };

  const safeTolerance = Number.isFinite(tolerance) && tolerance >= 0 ? tolerance : VIDEO_DRIFT_TOLERANCE_S;
  if (Math.abs(audioTime - videoTime) > safeTolerance) {
    return { type: "seek", time: Math.max(0, audioTime) };
  }

  return playing ? { type: "play" } : { type: "pause" };
}
