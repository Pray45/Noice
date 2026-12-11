import { beforeEach, describe, expect, it, vi } from "vitest";
import { fs, SRC_DIR } from "../../lib/testFiles";

vi.mock("../../lib/persist", () => ({
  persistStorage: () => ({
    getItem: async () => null,
    setItem: async () => {},
    removeItem: async () => {},
  }),
}));

import { buildCategories, type BuildContext, type RowSpec } from "./categories";
import { INITIAL_UPDATE_STATE } from "../../lib/updates";
import { useSettings, type SettingsValues } from "../../stores/settings";

function context(platform: BuildContext["platform"]): BuildContext {
  return {
    settings: useSettings.getState(),
    version: null,
    platform,
    navigate: vi.fn(),
    updates: { state: INITIAL_UPDATE_STATE, check: vi.fn(), install: vi.fn(), restart: vi.fn(), openPage: vi.fn() },
  };
}

function categoryRows(platform: BuildContext["platform"], category: "playback" | "library"): RowSpec[] {
  return buildCategories(context(platform)).find((item) => item.id === category)?.groups.flatMap((group) => group.rows) ?? [];
}

type ToggleCase = { id: string; key: keyof SettingsValues; reader: string; platform: BuildContext["platform"]; category?: "playback" | "library" };

const CASES: ToggleCase[] = [
  { id: "automix", key: "smartFade", reader: "lib/audio.ts", platform: "windows" },
  { id: "gapless", key: "gaplessPlayback", reader: "lib/audio.ts", platform: "windows" },
  { id: "skip-silence", key: "skipSilence", reader: "lib/audio.ts", platform: "windows" },
  { id: "jiosaavn-catalogue", category: "library", key: "jiosaavnEnabled", reader: "lib/jiosaavn.ts", platform: "windows" },
  { id: "autoplay", key: "autoplay", reader: "stores/player.ts", platform: "windows" },
  { id: "no-repeat-suggestions", key: "dontRepeatSuggestions", reader: "lib/useHomeFeed.ts", platform: "windows" },
  { id: "no-duplicate-queue", key: "noDuplicateQueue", reader: "stores/player.ts", platform: "windows" },
  { id: "restore-queue", key: "restoreQueueOnRestart", reader: "stores/player.ts", platform: "windows" },
  { id: "close-to-tray", key: "closeToTray", reader: "../src-tauri/src/window.rs", platform: "windows" },
  { id: "sponsor-block", key: "sponsorBlock", reader: "lib/sponsorBlock.ts", platform: "windows" },
  { id: "play-album-audio", key: "playAlbumAudio", reader: "stores/player.ts", platform: "windows" },
  { id: "pitch-follows-speed", key: "pitchFollowsSpeed", reader: "lib/audio.ts", platform: "windows" },
  { id: "media-shortcuts", key: "mediaShortcuts", reader: "lib/mediaShortcuts.ts", platform: "windows" },
  { id: "stats-for-nerds", key: "statsForNerds", reader: "components/NowPlaying.tsx", platform: "windows" },
];

const initialSettings = useSettings.getState();

describe("Playback toggles", () => {
  beforeEach(() => {
    useSettings.setState(initialSettings, true);
  });

  it("lists exactly the toggles covered by these tests", () => {
    expect(categoryRows("windows", "playback").filter((row) => row.toggle).map((row) => row.id).sort())
      .toEqual(CASES.filter((item) => !item.category).map((item) => item.id).sort());
    expect(categoryRows("windows", "library").some((row) => row.id === "jiosaavn-catalogue" && row.toggle)).toBe(true);
  });

  it.each(CASES)("$id flips $key in the store the player reads", ({ id, key, platform, category = "playback" }) => {
    const row = categoryRows(platform, category).find((candidate) => candidate.id === id);
    expect(row?.toggle).toBeDefined();
    const before = useSettings.getState()[key] as boolean;
    row?.toggle?.onChange(!before);
    expect(useSettings.getState()[key]).toBe(!before);
    row?.toggle?.onChange(before);
    expect(useSettings.getState()[key]).toBe(before);
  });

  it.each(CASES)("$id is read from its consumer, $reader", ({ key, reader }) => {
    expect(fs.readFileSync(`${SRC_DIR}${reader}`, "utf8")).toContain(key);
  });
});
