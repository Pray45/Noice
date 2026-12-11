import { describe, expect, it } from "vitest";
import { allowExplicit, filterExplicit } from "./explicitFilter";

describe("explicit filtering", () => {
  const tracks = [{ id: "clean", explicit: false }, { id: "explicit", explicit: true }];

  it("keeps all tracks when disabled", () => expect(filterExplicit(tracks, false)).toEqual(tracks));
  it("removes explicit tracks when enabled", () => expect(filterExplicit(tracks, true).map((track) => track.id)).toEqual(["clean"]));
  it("checks a single queue candidate", () => {
    expect(allowExplicit(tracks[1], true)).toBe(false);
    expect(allowExplicit(tracks[1], false)).toBe(true);
  });
});
