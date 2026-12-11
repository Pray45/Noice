import { useEffect, useState } from "react";
import type { ImportSong } from "./importParse";
import { matchSong } from "./importMatch";
import { withMatchSignal } from "./matchSignal";
import type { SearchSong } from "./searchParse";

export const MATCH_WORKERS = 4;

export type MatchState =
  | { status: "matched"; track: SearchSong }
  | { status: "missing" }
  | { status: "failed" }
  | { status: "cancelled" };

export function useSongMatches(
  songs: readonly ImportSong[],
  prefer: string,
  attempt: number,
  stop?: AbortSignal,
): (MatchState | undefined)[] {
  const [states, setStates] = useState<(MatchState | undefined)[]>([]);

  useEffect(() => {
    const results: (MatchState | undefined)[] = new Array<MatchState | undefined>(songs.length);
    const run = new AbortController();
    const halt = () => run.abort();
    let next = 0;
    let stopped = false;
    let frame: number | null = null;

    const flush = () => {
      frame = null;
      if (!stopped) setStates([...results]);
    };
    const schedule = () => {
      frame ??= requestAnimationFrame(flush);
    };

    run.signal.addEventListener("abort", () => {
      for (let index = 0; index < songs.length; index += 1) {
        if (results[index] === undefined) results[index] = { status: "cancelled" };
      }
      schedule();
    });
    if (stop?.aborted) halt();
    stop?.addEventListener("abort", halt);

    const worker = async () => {
      while (!run.signal.aborted && next < songs.length) {
        const index = next;
        next += 1;
        try {
          const track = await withMatchSignal(run.signal, () => matchSong(songs[index], prefer));
          if (run.signal.aborted && !track) return;
          results[index] = track ? { status: "matched", track } : { status: "missing" };
        } catch {
          if (run.signal.aborted) return;
          results[index] = { status: "failed" };
        }
        schedule();
      }
    };

    setStates((previous) => (previous.length === 0 ? previous : []));
    const workers = Array.from({ length: Math.min(MATCH_WORKERS, songs.length) }, () => worker());
    void Promise.all(workers);

    return () => {
      stopped = true;
      stop?.removeEventListener("abort", halt);
      run.abort();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [songs, prefer, attempt, stop]);

  return states;
}
