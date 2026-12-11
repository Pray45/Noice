import { ListDashes, ListPlus, Play } from "@phosphor-icons/react";
import { getArtistBundle } from "./artistBundle";
import { getAlbumPage, getPlaylistPage } from "./browse";
import { type PlaySource, resolvePlaySource, sourceLabel } from "./playQueue";
import { usePlayer } from "../stores/player";
import { type MenuItem, useUI } from "../stores/ui";

async function resolveWithToast(source: PlaySource) {
  const label = sourceLabel(source);
  if (source.type !== "tracks") useUI.getState().toast(`Loading ${label}…`);
  try {
    const resolved = await resolvePlaySource(source, {
      bundle: (artistId) => getArtistBundle(artistId),
      albumTracks: (albumId) => getAlbumPage(albumId).then((page) => page.tracks),
      playlistTracks: (playlistId) => getPlaylistPage(playlistId).then((page) => page.tracks),
      now: Date.now(),
    });
    if (!resolved) {
      useUI.getState().toast(`Couldn't build "${label}" right now`, "error");
      return null;
    }
    return resolved;
  } catch (error) {
    console.warn(`[noice] play source failed: ${String(error)}`);
    useUI.getState().toast("Couldn't play that right now", "error");
    return null;
  }
}

export async function startPlaySource(source: PlaySource): Promise<void> {
  const resolved = await resolveWithToast(source);
  if (resolved) usePlayer.getState().playQueue(resolved.tracks, 0, resolved.from);
}

export function sourceMenuItems(
  title: string,
  subtitle: string,
  thumb: string | null,
  source: PlaySource,
  round = false,
): MenuItem[] {
  const enqueue = (next: boolean) => async () => {
    const resolved = await resolveWithToast(source);
    if (!resolved) return;
    usePlayer.getState().addToQueue(resolved.tracks, next);
    useUI.getState().toast(next ? `Playing ${title} next` : `Added ${title} to queue`);
  };
  return [
    { label: "Play", icon: Play, onSelect: () => void startPlaySource(source) },
    { label: "Play next", icon: ListDashes, onSelect: () => void enqueue(true)() },
    { label: "Add to queue", icon: ListPlus, onSelect: () => void enqueue(false)() },
    { label: title, subject: { title, subtitle, thumb, round } },
  ];
}
