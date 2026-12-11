let origin = 0;

export function traceOn(): boolean {
  return import.meta.env.VITE_STREAM_TRACE === "1";
}

export function traceMark(label: string, detail = ""): void {
  const now = performance.now();
  if (label === "tap") origin = now;
  if (!traceOn()) return;
  console.debug(`[noice:stream] ${label} +${Math.round(now - origin)}ms${detail ? ` ${detail}` : ""}`);
}
