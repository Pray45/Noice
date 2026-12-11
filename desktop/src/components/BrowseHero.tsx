import type { MenuItem } from "../stores/ui";
import { Repeat, Shuffle } from "@phosphor-icons/react";
import { ActionMenu } from "./ActionMenu";
import { Icon } from "./Icon";
import { PlayRound } from "./PlayRound";
import type { Track } from "../types";

export const ROUND =
  "flex h-10 w-10 items-center justify-center rounded-[12px] [corner-shape:squircle] border border-separator bg-surface text-ink-1 hover:bg-hover disabled:opacity-[var(--disabled-opacity)] motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";
export const PILL =
  "inline-flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-body font-medium text-on-accent hover:opacity-90 disabled:opacity-[var(--disabled-opacity)] motion-safe:transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";
export const SHUFFLE_ROUND =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-wash text-ink-1 hover:bg-hover disabled:opacity-[var(--disabled-opacity)] motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";
export const GHOST_ICON =
  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-1 hover:bg-hover disabled:opacity-[var(--disabled-opacity)] motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

export function sameCollection(queue: Track[], tracks: Track[]): boolean {
  if (queue.length !== tracks.length) return false;
  const counts = new Map<string, number>();
  queue.forEach((track) => counts.set(track.id, (counts.get(track.id) ?? 0) + 1));
  return tracks.every((track) => {
    const count = counts.get(track.id) ?? 0;
    if (count === 0) return false;
    counts.set(track.id, count - 1);
    return true;
  });
}

type HeroControlsProps = {
  onShuffle: () => void;
  onPlay: () => void;
  shuffleDisabled: boolean;
  playDisabled: boolean;
  menu: MenuItem[];
  onRepeat: () => void;
  repeatActive: boolean;
  repeatLabel: string;
};

export function HeroControls({ onShuffle, onPlay, shuffleDisabled, playDisabled, menu, onRepeat, repeatActive, repeatLabel }: HeroControlsProps) {
  return (
    <>
      <PlayRound disabled={playDisabled} onClick={onPlay} />
      <button
        type="button"
        aria-label="Shuffle"
        title="Shuffle"
        disabled={shuffleDisabled}
        onClick={onShuffle}
        className={SHUFFLE_ROUND}
      >
        <Icon icon={Shuffle} />
      </button>
      <button type="button" aria-label={repeatLabel} title={repeatLabel} disabled={playDisabled} onClick={onRepeat} className={`${SHUFFLE_ROUND} ${repeatActive ? "bg-accent text-on-accent" : ""}`}>
        <Icon icon={Repeat} />
      </button>
      <ActionMenu items={menu} label="More options" triggerClass={GHOST_ICON} />
    </>
  );
}
