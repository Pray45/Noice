import { describe, expect, it, vi } from "vitest";

vi.mock("../../lib/persist", () => ({
  persistStorage: () => ({
    getItem: async () => null,
    setItem: async () => {},
    removeItem: async () => {},
  }),
}));

import { buildCategories, type BuildContext } from "./categories";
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

function allText(ctx: BuildContext): string {
  return JSON.stringify(
    buildCategories(ctx).map((category) => ({
      label: category.label,
      groups: category.groups.map((group) => ({
        title: group.title,
        note: group.note,
        rows: group.rows.map(({ id, title, note }) => ({ id, title, note })),
      })),
    })),
  );
}

describe("settings without Google Drive", () => {
  it("has no Drive sync row and no Drive or Google wording", () => {
    const text = allText(context());
    expect(text).not.toMatch(/drive-sync-status|Drive|Google/);
  });
});
