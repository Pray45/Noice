import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/persist", () => ({
  persistStorage: () => ({
    getItem: async () => null,
    setItem: async () => {},
    removeItem: async () => {},
  }),
}));

import { buildCategories, type BuildContext, type RowSpec } from "./categories";
import { INITIAL_UPDATE_STATE } from "../../lib/updates";
import { useSettings } from "../../stores/settings";

function context(platform: BuildContext["platform"], nativeAudio?: boolean): BuildContext {
  return {
    settings: useSettings.getState(),
    version: null,
    platform,
    navigate: vi.fn(),
    nativeAudio,
    updates: { state: INITIAL_UPDATE_STATE, check: vi.fn(), install: vi.fn(), restart: vi.fn(), openPage: vi.fn() },
  };
}

function exclusiveRow(ctx: BuildContext): RowSpec | undefined {
  return buildCategories(ctx)
    .find((category) => category.id === "sound")
    ?.groups.flatMap((group) => group.rows)
    .find((row) => row.id === "exclusive-output");
}

beforeEach(() => {
  useSettings.setState({ exclusiveOutput: false });
});

afterEach(() => {
  useSettings.setState({ exclusiveOutput: false });
});

describe("Exclusive output row", () => {
  it("is shown on desktop only when native audio is available", () => {
    expect(exclusiveRow(context("windows", true))).toBeDefined();
    expect(exclusiveRow(context("linux", true))).toBeDefined();
    expect(exclusiveRow(context("macos", true))).toBeDefined();
    expect(exclusiveRow(context("windows", false))).toBeUndefined();
    expect(exclusiveRow(context("windows"))).toBeUndefined();
    expect(exclusiveRow(context("android"))).toBeUndefined();
  });

  it("starts off and writes the setting when toggled", () => {
    const row = exclusiveRow(context("windows", true));
    expect(row?.toggle?.checked).toBe(false);
    row?.toggle?.onChange(true);
    expect(useSettings.getState().exclusiveOutput).toBe(true);
    expect(exclusiveRow(context("windows", true))?.toggle?.checked).toBe(true);
  });
});
