type ExplicitTrack = { explicit: boolean };

export function filterExplicit<T extends ExplicitTrack>(tracks: readonly T[], hideExplicit: boolean): T[] {
  return hideExplicit ? tracks.filter((track) => !track.explicit) : [...tracks];
}

export function allowExplicit(track: ExplicitTrack, hideExplicit: boolean): boolean {
  return !hideExplicit || !track.explicit;
}
