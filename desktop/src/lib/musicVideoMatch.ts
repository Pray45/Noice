import type { Track } from "../types";
import { artistNamesOf } from "./artistMatch";
import { normalizeTitle } from "./normalizeTitle";

export function cleanMusicVideoTitle(title: string): string {
  return normalizeTitle(title);
}

export function sameMusicArtist(expected: string, actual: string): boolean {
  const wanted = artistNamesOf(expected).sort();
  const found = artistNamesOf(actual).sort();
  return wanted.length > 0 && wanted.length === found.length && wanted.every((name, index) => name === found[index]);
}

export function matchesMusicVideo(track: Track, candidate: Track, minimumDuration: number, maximumDuration: number): boolean {
  const title = cleanMusicVideoTitle(candidate.title);
  const songTitle = cleanMusicVideoTitle(track.title);
  const artist = cleanMusicVideoTitle(track.artist);
  const runtime = candidate.duration ?? 0;
  return (title === songTitle || title === `${artist} ${songTitle}`)
    && sameMusicArtist(track.artist, candidate.artist)
    && runtime >= minimumDuration
    && runtime <= maximumDuration;
}
