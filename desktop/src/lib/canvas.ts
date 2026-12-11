export type CanvasClip = { url: string };

export const CANVAS_CACHE_LIMIT = 256;

const clips = new Map<string, CanvasClip>();
const misses = new Map<string, number>();

export const CANVAS_MISS_TTL_MS = 30 * 60 * 1000;

export function rememberCanvasClip(trackId: string, clip: CanvasClip): void {
  clips.delete(trackId);
  clips.set(trackId, clip);
  if (clips.size > CANVAS_CACHE_LIMIT) {
    const oldest = clips.keys().next().value;
    if (oldest !== undefined) clips.delete(oldest);
  }
}

export function canvasClipFor(trackId: string): CanvasClip | null {
  return clips.get(trackId) ?? null;
}

export function rememberCanvasMiss(trackId: string, now: number = Date.now()): void {
  misses.delete(trackId);
  misses.set(trackId, now);
  if (misses.size > CANVAS_CACHE_LIMIT) {
    const oldest = misses.keys().next().value;
    if (oldest !== undefined) misses.delete(oldest);
  }
}

export function canvasMissFor(trackId: string, now: number = Date.now()): boolean {
  const at = misses.get(trackId);
  if (at === undefined) return false;
  if (now - at < CANVAS_MISS_TTL_MS) return true;
  misses.delete(trackId);
  return false;
}
