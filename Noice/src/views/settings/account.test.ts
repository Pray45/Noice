import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/persist", () => ({
  persistStorage: () => ({
    getItem: async () => null,
    setItem: async () => {},
    removeItem: async () => {},
  }),
}));

import { buildCategories, CATEGORY_IDS, type BuildContext } from "./categories";
import { INITIAL_UPDATE_STATE } from "../../lib/updates";
import { useSettings } from "../../stores/settings";

function context(): BuildContext {
  return {
    settings: useSettings.getState(),
    version: null,
    platform: "windows",
    navigate: vi.fn(),
    updates: { state: INITIAL_UPDATE_STATE, check: vi.fn(), install: vi.fn(), restart: vi.fn(), openPage: vi.fn() },
  };
}

describe("settings without account or login", () => {
  it("excludes account and scrobbling categories", () => {
    const ids = buildCategories(context()).map((category) => category.id);
    expect(ids).toEqual([...CATEGORY_IDS]);
    expect(ids).not.toContain("account");
    expect(ids).not.toContain("scrobbling");
  });

  it("has no import row and keeps song versions under playback", () => {
    const everywhere = buildCategories(context()).flatMap((category) => category.groups.flatMap((group) => group.rows.map((row) => row.id)));
    expect(everywhere).not.toContain("import-playlists");
    const playback = buildCategories(context()).find((category) => category.id === "playback");
    expect(playback?.groups.flatMap((group) => group.rows.map((row) => row.id))).toContain("song-versions");
  });
});
