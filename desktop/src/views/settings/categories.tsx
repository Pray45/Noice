import { LANGUAGES, t } from "../../lib/i18n";
import { VinylRecord, Warning, ChartBar, Waveform, CloudArrowDown, Cloud, Gauge, Database, Trash, DownloadSimple, Export, EyeSlash, FadersHorizontal, FastForward, FastForwardCircle, FileArrowDown, FileText, FunnelSimple, FolderSimple, FolderOpen, GameController, Globe, Infinity, Info, Keyboard, LinkSimple, LockSimple, DeviceMobile, List, MicrophoneStage, MusicNote, MusicNotes, PaintBrush, PauseCircle, PlayCircle, Prohibit, ArrowClockwise, ArrowsInLineHorizontal, SlidersHorizontal, Sparkle, SpeakerHigh, SpeakerSimpleSlash, SquareHalf, Stack, Sun, TextT, Translate, Tray, VideoCamera, WifiHigh, CircleHalf, CaretDown, ShieldCheck, type Icon as PhosphorIcon } from "@phosphor-icons/react";
import { useEffect, useState, type ReactNode } from "react";
import { AboutHeader, AboutMaker, GITHUB_URL, LICENSE_URL, WEBSITE_URL } from "./AboutSettings";
import { Equalizer } from "../../components/Equalizer";
import { AndroidUpdateControl } from "./AndroidUpdateControl";
import { OutputDevicePicker } from "../../components/OutputDevicePicker";
import { RadioGroup, type RadioOption } from "../../components/RadioGroup";
import { ActionMenu } from "../../components/ActionMenu";
import type { SettingRowProps } from "../../components/SettingRow";
import { Slider } from "../../components/Slider";
import { SettingsButton } from "../../components/SettingsButton";
import { APP_NAME } from "../../lib/app";
import type { Platform } from "../../lib/bridge";
import { APP_FONTS, fontStack, isAppFont } from "../../lib/fonts";
import { exclusiveActive } from "../../lib/exclusive";
import { DOWNLOAD_PAGE, RELEASES_PAGE, actionLabel, updateCopy, type UpdateState } from "../../lib/updates";
import { MATCH_LANGUAGE_OPTIONS } from "../../lib/importLanguage";
import { chooseDownloadFolder } from "../../lib/downloads";
import { confirmImportBackup, exportBackup } from "../../lib/importBackup";
import { useErase } from "../../stores/erase";
import { useLocalLibrary } from "../../stores/localLibrary";
import type { View } from "../../stores/navigation";
import type { DiscordContext } from "./discord";
import type { SettingsState, SettingsValues } from "../../stores/settings";
import { CROSSFADE_LIMIT, DOWNLOAD_QUALITIES, LOUDNESS_LEVELS, LYRICS_OFFSET_LIMIT, LYRICS_PROVIDERS, LYRICS_TEXT_SIZES, PLAYBACK_SPEED_RANGE, STREAMING_QUALITIES, TRANSPOSE_RANGE, toggleLyricsProvider, type ShortcutBindings } from "../../stores/settings";

export const CATEGORY_IDS = [
  "playback",
  "sound",
  "lyrics",
  "display",
  "library",
  "data",
  "about",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];
export type RowSpec = SettingRowProps & { id: string };

export type SettingsGroup = {
  title?: string;
  note?: string;
  searchTerms?: string[];
  rows: RowSpec[];
  body?: ReactNode;
  compact?: boolean;
};

export type SettingsCategory = {
  id: CategoryId;
  label: string;
  icon: PhosphorIcon;
  groups: SettingsGroup[];
};

type UpdatesContext = {
  state: UpdateState;
  check: () => void;
  install: () => void;
  restart: () => void;
  openPage: (url: string) => void;
};

export type BuildContext = {
  settings: SettingsState;
  version: string | null;
  platform: Platform;
  navigate: (view: View) => void;
  updates: UpdatesContext;
  discord?: DiscordContext;
  nativeAudio?: boolean;
  motionReduced?: boolean;
};

type BooleanKey = {
  [K in keyof SettingsValues]-?: SettingsValues[K] extends boolean ? K : never;
}[keyof SettingsValues];

const THEME_OPTIONS = ["system", "light", "dark"] as const;

type Choice = (typeof THEME_OPTIONS | typeof STREAMING_QUALITIES | typeof DOWNLOAD_QUALITIES
  | typeof LOUDNESS_LEVELS | typeof LYRICS_TEXT_SIZES)[number];

function choices<T extends Choice>(values: readonly T[]): RadioOption<T>[] {
  return values.map((value) => ({ value, label: t(`settings.choice.${value}`) }));
}

const SHORTCUT_KEYS: (keyof ShortcutBindings)[] = ["playPause", "next", "previous", "volumeUp", "volumeDown"];

function shortcutLabel(key: keyof ShortcutBindings): string {
  return t(`settings.shortcut.${key}`);
}

function shortcutCombo(event: KeyboardEvent): string | null {
  if (event.key === "Escape") return null;
  const modifiers = [event.ctrlKey ? "Ctrl" : "", event.altKey ? "Alt" : "", event.shiftKey ? "Shift" : "", event.metaKey ? "Meta" : ""].filter(Boolean);
  const key = event.key.length === 1 ? event.key.toUpperCase() : event.key;
  return modifiers.length > 0 ? [...modifiers, key].join("+") : key;
}

function ShortcutEditor({ settings }: { settings: SettingsState }) {
  const [recording, setRecording] = useState<keyof ShortcutBindings | null>(null);
  useEffect(() => {
    if (!recording) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      if (event.key === "Escape") {
        setRecording(null);
        return;
      }
      const combo = shortcutCombo(event);
      if (!combo) return;
      settings.setValue("shortcutBindings", { ...settings.shortcutBindings, [recording]: combo });
      setRecording(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [recording, settings]);
  return <div className="flex flex-col items-end gap-1">
    {SHORTCUT_KEYS.map((key) => <div key={key} className="flex items-center gap-3">
      <span className="text-meta text-ink-2">{shortcutLabel(key)}: {settings.shortcutBindings[key]}</span>
      <SettingsButton onClick={() => setRecording(key)}>{recording === key ? t("settings.action.pressKey") : t("settings.action.change")}</SettingsButton>
    </div>)}
  </div>;
}

function flag(settings: SettingsState, key: BooleanKey) {
  return {
    checked: settings[key],
    onChange: (value: boolean) => settings.setValue(key, value),
  };
}

function formatSpeed(speed: number) {
  return t("settings.value.speed", { speed: Number(speed.toFixed(2)) });
}

function formatLyricsShift(offset: number) {
  if (offset === 0) return t("settings.value.seconds", { seconds: 0 });
  const amount = Number(Math.abs(offset).toFixed(2));
  return t(offset > 0 ? "settings.value.later" : "settings.value.earlier", { seconds: amount });
}

function crossfadeValue(seconds: number) {
  if (seconds > 0) return t("settings.value.seconds", { seconds });
  return t("settings.value.off");
}

function playbackCategory(context: BuildContext): SettingsCategory {
  const { settings: s, platform } = context;
  const exclusive = exclusiveActive(s.exclusiveOutput, context.nativeAudio ?? false);
  const gaplessBlocked = exclusive || s.smartFade || s.crossfadeSeconds > 0;
  const gaplessReason = exclusive ? t("settings.row.exclusiveOutput")
    : s.smartFade ? t("settings.row.automix") : t("settings.row.crossfade");
  const transitions: RowSpec[] = [
    {
      id: "crossfade",
      icon: FadersHorizontal,
      title: t("settings.row.crossfade"),
      value: crossfadeValue(s.crossfadeSeconds),
      note: exclusive ? t("settings.note.crossfadeBypass") : t("settings.note.crossfadeRange"),
      control: (
        <Slider
          label={t("settings.row.crossfade")}
          valueText={crossfadeValue(s.crossfadeSeconds)}
          defaultValue={0}
          min={0}
          max={CROSSFADE_LIMIT}
          step={1}
          value={s.crossfadeSeconds}
          onChange={s.setCrossfadeSeconds}
        />
      ),
    },
    {
      id: "automix",
      icon: Sparkle,
      title: t("settings.row.automix"),
      note: exclusive ? t("settings.note.automixBypass") : t("settings.note.automix"),
      toggle: flag(s, "smartFade"),
    },
    {
      id: "gapless",
      icon: ArrowsInLineHorizontal,
      title: t("settings.row.gapless"),
      note: gaplessBlocked
        ? t(s.gaplessPlayback ? "settings.note.gaplessRestores" : "settings.note.gaplessBlocked", { reason: gaplessReason })
        : t("settings.note.gapless"),
      disabled: gaplessBlocked,
      toggle: { ...flag(s, "gaplessPlayback"), checked: !gaplessBlocked && s.gaplessPlayback },
    },
    {
      id: "skip-silence",
      icon: FastForward,
      title: t("settings.row.skipSilence"),
      note: t("settings.note.skipSilence"),
      toggle: flag(s, "skipSilence"),
    },
  ];
  const queue: RowSpec[] = [
    {
      id: "autoplay",
      icon: Infinity,
      title: t("settings.row.autoplay"),
      note: t("settings.note.autoplay"),
      toggle: flag(s, "autoplay"),
    },
    {
      id: "no-duplicate-queue",
      icon: Prohibit,
      title: t("settings.row.noDuplicates"),
      note: t("settings.note.noDuplicates"),
      toggle: flag(s, "noDuplicateQueue"),
    },
    {
      id: "restore-queue",
      icon: ArrowClockwise,
      title: t("settings.row.restoreQueue"),
      toggle: flag(s, "restoreQueueOnRestart"),
    },
  ];
  const behavior: RowSpec[] = [
    {
      id: "sponsor-block",
      icon: FastForwardCircle,
      title: t("settings.row.sponsorBlock"),
      note: t("settings.note.sponsorBlock"),
      toggle: flag(s, "sponsorBlock"),
    },
    {
      id: "play-album-audio",
      icon: VinylRecord,
      title: t("settings.row.playAlbumAudio"),
      note: t("settings.note.playAlbumAudio"),
      toggle: flag(s, "playAlbumAudio"),
    },
    {
      id: "no-repeat-suggestions",
      icon: EyeSlash,
      title: t("settings.row.hideRecentSuggestions"),
      note: t("settings.note.hideRecentSuggestions"),
      toggle: flag(s, "dontRepeatSuggestions"),
    },
    {
      id: "playback-speed",
      icon: Gauge,
      title: t("settings.row.speed"),
      value: formatSpeed(s.playbackSpeed),
      note: t("settings.note.speedRange"),
      control: (
        <Slider
          label={t("settings.row.speed")}
          valueText={formatSpeed(s.playbackSpeed)}
          defaultValue={1}
          min={PLAYBACK_SPEED_RANGE[0]}
          max={PLAYBACK_SPEED_RANGE[1]}
          step={0.05}
          value={s.playbackSpeed}
          onChange={s.setPlaybackSpeed}
        />
      ),
    },
    {
      id: "pitch-follows-speed",
      icon: Waveform,
      title: t("settings.row.pitchFollowsSpeed"),
      note: t("settings.note.pitchFollowsSpeed"),
      toggle: flag(s, "pitchFollowsSpeed"),
    },
    {
      id: "transpose",
      icon: MusicNotes,
      title: t("settings.row.transpose"),
      value: t("settings.value.semitones", { semitones: s.transpose }),
      control: <Slider label={t("settings.row.transpose")} valueText={t("settings.value.semitones", { semitones: s.transpose })} defaultValue={0} min={TRANSPOSE_RANGE[0]} max={TRANSPOSE_RANGE[1]} step={1} value={s.transpose} onChange={(value) => s.setValue("transpose", value)} />,
    },
  ];

  if (platform === "windows") {
    behavior.push({
      id: "close-to-tray",
      icon: Tray,
      title: t("settings.row.pauseToTray"),
      note: t("settings.note.closeToTray"),
      toggle: flag(s, "closeToTray"),
    });
  }

  const shortcuts: SettingsGroup = {
    title: t("settings.group.keyboardShortcuts"),
    rows: platform === "android" ? [] : [
      {
        id: "media-shortcuts",
        icon: Keyboard,
        title: t("settings.row.mediaShortcuts"),
        toggle: flag(s, "mediaShortcuts"),
      },
      {
        id: "shortcut-bindings",
        icon: Keyboard,
        title: t("settings.row.shortcutBindings"),
        stacked: true,
        control: <ShortcutEditor settings={s} />,
      },
    ],
  };

  const advanced: RowSpec[] = [{
    id: "stats-for-nerds",
    icon: ChartBar,
    title: t("settings.row.stats"),
    note: t("settings.note.stats"),
    toggle: flag(s, "statsForNerds"),
  }];

  advanced.push({
    id: "song-versions",
    icon: Translate,
    title: t("settings.row.songVersions"),
    note: t("settings.note.songVersions"),
    stacked: true,
    control: (
      <RadioGroup
        label={t("settings.row.songVersions")}
        options={MATCH_LANGUAGE_OPTIONS.map((option) => option.value ? option : { ...option, label: t("settings.choice.any") })}
        chips
        value={s.matchLanguage}
        onChange={(value) => s.setValue("matchLanguage", value)}
      />
    ),
  });

  return {
    id: "playback",
    label: t("settings.category.playback"),
    icon: PlayCircle,
    groups: [
      { title: t("settings.group.transitions"), rows: transitions },
      { title: t("settings.group.queue"), rows: queue },
      { title: t("settings.group.playbackBehavior"), rows: behavior },
      shortcuts,
      { title: t("settings.group.advanced"), rows: advanced },
    ].filter((group) => group.rows.length > 0),
  };
}

function outputRow({ settings: s, platform }: BuildContext): RowSpec {
  if (platform === "windows") {
    return {
      id: "output-device",
      icon: SpeakerHigh,
      title: t("settings.row.outputDevice"),
      note: s.audioSinkId ? t("settings.note.outputPinned") : t("settings.note.outputDefault"),
      control: <OutputDevicePicker />,
    };
  }
  if (platform === "macos") {
    return { id: "output-device", icon: SpeakerHigh, title: t("settings.row.outputDevice"), note: t("settings.note.outputSystem") };
  }
  return { id: "output-device", icon: SpeakerHigh, title: t("settings.row.outputDevice"), note: t("settings.note.outputSystem"), disabled: true };
}

function soundCategory(context: BuildContext): SettingsCategory {
  const { settings: s } = context;
  const exclusive = exclusiveActive(s.exclusiveOutput, context.nativeAudio ?? false);
  const equalizing = s.eqEnabled && !exclusive;
  const qualityTitle = context.platform === "android" ? t("settings.row.wifiQuality") : t("settings.row.streamingQuality");
  const qualityNote = s.dataSaver ? t("settings.note.streamingOverride")
    : t("settings.note.streamingQuality");
  return {
    id: "sound",
    label: t("settings.category.sound"),
    icon: Waveform,
    groups: [
      {
        title: t("settings.group.audioQuality"),
        rows: [
          {
            id: "streaming-quality",
            icon: WifiHigh,
            title: qualityTitle,
            note: qualityNote,
            searchTerms: ["streaming", "wifi"],
            control: (
              <RadioGroup
                label={qualityTitle}
                options={choices(STREAMING_QUALITIES)}
                value={s.streamingQuality}
                onChange={(value) => s.setValue("streamingQuality", value)}
              />
            ),
          },
          ...(context.platform === "android"
            ? [
                {
                  id: "mobile-streaming-quality",
                  icon: DeviceMobile,
                  title: t("settings.row.mobileQuality"),
                  searchTerms: ["streaming"],
                  stacked: true,
                  control: (
                    <RadioGroup
                      label={t("settings.row.mobileQuality")}
                      options={choices(STREAMING_QUALITIES)}
                      value={s.mobileStreamingQuality}
                      onChange={(value) => s.setValue("mobileStreamingQuality", value)}
                    />
                  ),
                },
              ]
            : []),
          {
            id: "volume-leveling",
            icon: SpeakerHigh,
            title: t("settings.row.volumeLeveling"),
            note: exclusive ? t("settings.note.levelingBypass") : t("settings.note.volumeLeveling"),
            control: (
              <RadioGroup
                label={t("settings.row.volumeLeveling")}
                options={choices(LOUDNESS_LEVELS)}
                value={s.loudnessLevel}
                onChange={(value) => s.setValue("loudnessLevel", value)}
              />
            ),
          },
        ],
      },
      {
        title: t("settings.group.audioOutput"),
        rows: [
          outputRow(context),
          ...(context.nativeAudio
            ? [
                {
                  id: "exclusive-output",
                  icon: LockSimple,
                  title: t("settings.row.exclusiveOutput"),
                  note: t("settings.note.exclusive"),
                  toggle: flag(s, "exclusiveOutput"),
                },
              ]
            : []),
        ],
      },
      {
        rows: [
          {
            id: "equalizer",
            icon: SlidersHorizontal,
            title: t("settings.row.equalizer"),
            note: exclusive ? t("settings.note.eqExclusive")
              : equalizing ? t("settings.note.eqOn")
                : t("settings.note.eqOff"),
            toggle: flag(s, "eqEnabled"),
          },
        ],
        body: <Equalizer active={equalizing} />,
      },
      {
        rows: [
          {
            id: "prevent-clipping",
            icon: Warning,
            title: t("settings.row.preventClipping"),
            note: equalizing ? t("settings.note.clippingOn")
              : t("settings.note.clippingOff"),
            disabled: !equalizing,
            toggle: { ...flag(s, "eqAutoHeadroom"), checked: equalizing && s.eqAutoHeadroom },
          },
        ],
      },
    ],
  };
}

function lyricsCategory({ settings: s }: BuildContext): SettingsCategory {
  const syncedOff = !s.syncedLyrics;
  return {
    id: "lyrics",
    label: t("settings.category.lyrics"),
    icon: MicrophoneStage,
    groups: [
      {
        title: t("settings.group.lyricDisplay"),
        rows: [
          {
            id: "synced-lyrics",
            icon: MicrophoneStage,
            title: t("settings.row.syncedLyrics"),
            toggle: flag(s, "syncedLyrics"),
          },
          {
            id: "blur-lyrics",
            icon: Stack,
            title: t("settings.row.blurLyrics"),
            note: syncedOff ? t("settings.note.requiresSynced") : undefined,
            toggle: flag(s, "blurUnfocusedLyrics"),
            disabled: syncedOff,
          },
          {
            id: "romanized-lyrics",
            icon: Translate,
            title: t("settings.row.romanized"),
            note: t("settings.note.romanized"),
            toggle: flag(s, "romanizeLyrics"),
            disabled: syncedOff,
          },
          {
            id: "lyrics-timing",
            icon: ArrowClockwise,
            title: t("settings.row.timing"),
            value: formatLyricsShift(s.lyricsOffset),
            note: t("settings.note.timingRange"),
            disabled: syncedOff,
            control: (
              <Slider
                label={t("settings.row.timing")}
                valueText={formatLyricsShift(s.lyricsOffset)}
                defaultValue={0}
                min={-LYRICS_OFFSET_LIMIT}
                max={LYRICS_OFFSET_LIMIT}
                step={0.05}
                value={s.lyricsOffset}
                onChange={s.setLyricsOffset}
                disabled={syncedOff}
              />
            ),
          },
          {
            id: "lyrics-text-size",
            icon: TextT,
            title: t("settings.row.textSize"),
            control: (
              <RadioGroup
                label={t("settings.row.textSize")}
                options={choices(LYRICS_TEXT_SIZES)}
                value={s.lyricsTextSize}
                onChange={(value) => s.setValue("lyricsTextSize", value)}
              />
            ),
          },
        ],
      },
      {
        title: t("settings.row.sources"),
        compact: true,
        note: t("settings.note.lyricsSources"),
        rows: LYRICS_PROVIDERS.map((provider) => ({
          id: `lyrics-provider-${provider.id}`,
          icon: MicrophoneStage,
          title: provider.label,
          toggle: {
            checked: s.lyricsProviders.includes(provider.id),
            onChange: () =>
              s.setValue("lyricsProviders", toggleLyricsProvider(s.lyricsProviders, provider.id)),
          },
        })),
      },
    ],
  };
}

function displayCategory(context: BuildContext): SettingsCategory {
  const { settings: s, navigate } = context;
  const motionReduced = s.reduceAnimation || context.motionReduced;
  const coversUnavailable = s.dataSaver || motionReduced;
  const coversReason = s.dataSaver && motionReduced ? t("settings.value.coverReasons")
    : s.dataSaver ? t("settings.value.coverDataSaver") : t("settings.value.coverReducedMotion");
  return {
    id: "display",
    label: t("settings.category.display"),
    icon: PaintBrush,
    groups: [
      {
        title: t("settings.group.appearance"),
        rows: [
          {
            id: "theme",
            icon: CircleHalf,
            title: t("settings.row.theme"),
            note: t("settings.note.systemTheme"),
            control: (
              <RadioGroup
                label={t("settings.row.theme")}
                options={choices(THEME_OPTIONS)}
                value={s.theme}
                onChange={(value) => s.setTheme(value)}
              />
            ),
          },
          {
            id: "language",
            icon: Translate,
            title: t("settings.language"),
            note: t("settings.languageNote"),
            control: (
              <ActionMenu
                label={t("settings.language")}
                icon={CaretDown}
                placement="down"
                triggerText={
                  s.language === "system"
                    ? t("settings.languageSystem")
                    : (LANGUAGES.find((option) => option.code === s.language)?.nativeName ?? s.language)
                }
                triggerClass="flex min-h-10 [@media(pointer:coarse)]:min-h-11 max-w-full items-center gap-2 rounded-[12px] border border-separator bg-transparent px-4 text-body text-ink-1 hover:bg-hover motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                items={[
                  {
                    label: t("settings.languageSystem"),
                    checked: s.language === "system",
                    onSelect: () => s.setValue("language", "system"),
                  },
                  ...LANGUAGES.map((option) => ({
                    label: option.nativeName,
                    checked: s.language === option.code,
                    onSelect: () => s.setValue("language", option.code),
                  })),
                ]}
              />
            ),
          },
          {
            id: "accent",
            icon: PaintBrush,
            title: t("settings.row.accent"),
            note: t("settings.note.accent"),
            stacked: true,
            control: (
              <div className="flex flex-wrap items-center gap-3">
                <RadioGroup
                  label={t("settings.row.accent")}
                  options={[{ value: "default", label: t("settings.choice.default") }, { value: "system", label: t("settings.choice.followSystem") }]}
                  chips
                  value={s.accent === "system" ? "system" : "default"}
                  onChange={(value) => s.setValue("accent", value)}
                />
                <input aria-label={t("settings.action.customColour")} type="color" value={s.accent.startsWith("#") ? s.accent : "#3a5bd9"} onChange={(event) => s.setValue("accent", event.target.value as `#${string}`)} />
              </div>
            ),
          },
          {
            id: "app-font",
            icon: TextT,
            title: t("settings.row.appFont"),
            stacked: true,
            control: (
              <RadioGroup
                label={t("settings.row.appFont")}
                chips
                options={APP_FONTS.map((font) => ({ value: font.id, label: t(`settings.font.${font.id}`), fontFamily: fontStack(font.id) }))}
                value={s.appFont}
                onChange={(value) => {
                  if (isAppFont(value)) s.setValue("appFont", value);
                }}
              />
            ),
          },
        ],
      },
      {
        title: t("settings.group.accessibility"),
        rows: [
          {
            id: "reduce-animation",
            icon: PauseCircle,
            title: t("settings.row.reduceAnimation"),
            note: t("settings.note.reduceAnimation"),
            toggle: flag(s, "reduceAnimation"),
          },
          ...(context.platform === "android"
            ? [
                {
                  id: "vibration-feedback",
                  icon: DeviceMobile,
                  title: t("settings.row.vibration"),
                  note: t("settings.note.vibration"),
                  toggle: flag(s, "haptics"),
                },
              ]
            : []),
          {
            id: "reduce-transparency",
            icon: SquareHalf,
            title: t("settings.row.reduceTransparency"),
            note: t("settings.note.reduceTransparency"),
            toggle: flag(s, "reduceDynamicBlur"),
          },
        ],
      },
      {
        title: t("settings.group.player"),
        rows: [
          {
            id: "animated-covers",
            icon: VideoCamera,
            title: t("settings.row.animatedCovers"),
            note: coversUnavailable
              ? t(s.animatedCovers ? "settings.note.coverResumes" : "settings.note.coverUnavailable", { reason: coversReason })
              : t("settings.note.animatedCovers"),
            disabled: coversUnavailable,
            toggle: { ...flag(s, "animatedCovers"), checked: !coversUnavailable && s.animatedCovers },
          },
          {
            id: "music-videos",
            icon: VideoCamera,
            title: t("settings.row.musicVideos"),
            note: t("settings.note.musicVideos"),
            toggle: flag(s, "musicVideos"),
          },
          {
            id: "hide-volume-bar",
            icon: SpeakerSimpleSlash,
            title: t("settings.row.hideVolume"),
            note: t("settings.note.hideVolume"),
            toggle: flag(s, "hideVolumeBar"),
          },
          {
            id: "keep-screen-awake",
            icon: Sun,
            title: t("settings.row.keepAwake"),
            note: t("settings.note.keepAwake"),
            toggle: flag(s, "keepScreenAwake"),
          },
          {
            id: "data-saver",
            icon: Gauge,
            title: t("settings.row.dataSaver"),
            note: t("settings.note.dataSaver"),
            toggle: flag(s, "dataSaver"),
          },
        ],
      },
      {
        title: t("settings.group.content"),
        rows: [
          {
            id: "hide-explicit",
            icon: Prohibit,
            title: t("settings.row.hideExplicit"),
            note: t("settings.note.hideExplicit"),
            toggle: flag(s, "hideExplicit"),
          },
          {
            id: "restricted-mode",
            icon: ShieldCheck,
            title: t("settings.row.restrictedMode"),
            note: t("settings.note.restrictedMode"),
            toggle: flag(s, "restrictedMode"),
          },
        ],
      },
      {
        title: t("settings.group.home"),
        rows: [
          {
            id: "home-sections",
            icon: List,
            title: t("settings.row.homeSections"),
            control: <SettingsButton onClick={() => navigate({ name: "settings", param: "home-sections" })}>{t("settings.action.manage")}</SettingsButton>,
          },
        ],
      },
      ...(context.discord?.status.available
        ? [
            {
              title: "Discord",
              rows: [
                {
                  id: "discord-rich-presence",
                  icon: GameController,
                  title: t("settings.row.discord"),
                  note: context.discord.status.connected
                    ? t("settings.note.discordOn")
                    : t("settings.note.discordOff"),
                  toggle: {
                    checked: context.discord.status.enabled,
                    onChange: (value: boolean) => context.discord?.setEnabled(value),
                  },
                },
              ],
            },
          ]
        : []),
    ],
  };
}

function libraryCategory(context: BuildContext): SettingsCategory {
  const { settings: s, navigate } = context;
  return {
    id: "library",
    label: t("settings.category.library"),
    icon: VinylRecord,
    groups: [
      {
        title: t("settings.group.localMusic"),
        rows: [
          {
            id: "local-folders",
            icon: FolderOpen,
            title: t("settings.row.localFolders"),
            note: t("settings.note.localFolders"),
            control: <SettingsButton onClick={() => navigate({ name: "local" })}>{t("settings.action.manageFolders")}</SettingsButton>,
          },
          {
            id: "rescan-library",
            icon: ArrowClockwise,
            title: t("settings.row.rescan"),
            note: t("settings.note.rescan"),
            control: <SettingsButton onClick={() => void useLocalLibrary.getState().scan()}>{t("settings.action.rescan")}</SettingsButton>,
          },
          {
            id: "filter-non-music",
            icon: FunnelSimple,
            title: t("settings.row.filterNonMusic"),
            note: t("settings.note.filterNonMusic"),
            toggle: flag(s, "filterNonMusicAudio"),
          },
        ],
      },
      {
        title: t("settings.group.downloads"),
        rows: [
          {
            id: "auto-download-liked",
            icon: CloudArrowDown,
            title: t("settings.row.autoDownload"),
            note: t("settings.note.autoDownload"),
            toggle: flag(s, "autoDownloadLiked"),
          },
          {
            id: "keep-playlists-updated",
            icon: ArrowClockwise,
            title: t("settings.row.keepPlaylists"),
            note: t("settings.note.keepPlaylists"),
            toggle: flag(s, "keepPlaylistsUpdated"),
          },
          {
            id: "download-folder",
            icon: FolderSimple,
            title: t("settings.row.downloadFolder"),
            note: s.downloadDir ?? t("settings.note.downloadFolder", { app: APP_NAME }),
            control: <SettingsButton onClick={() => void chooseDownloadFolder()}>{t("settings.action.choose")}</SettingsButton>,
          },
          {
            id: "download-quality",
            icon: DownloadSimple,
            title: t("settings.row.downloadQuality"),
            note: t("settings.note.downloadQuality"),
            control: (
              <RadioGroup
                label={t("settings.row.downloadQuality")}
                options={choices(DOWNLOAD_QUALITIES)}
                value={s.downloadQuality}
                onChange={(value) => s.setValue("downloadQuality", value)}
              />
            ),
          },
          ...(context.platform === "android"
            ? [
                {
                  id: "download-wifi-only",
                  icon: WifiHigh,
                  title: t("settings.row.wifiOnly"),
                  note: t("settings.note.wifiOnly"),
                  toggle: flag(s, "downloadWifiOnly"),
                },
              ]
            : []),
          {
            id: "export-downloads",
            icon: Export,
            title: t("settings.row.exportDownloads"),
            note: t("settings.note.exportDownloads", { app: APP_NAME }),
            value: s.exportDownloads ? `Music/${APP_NAME}` : undefined,
            toggle: flag(s, "exportDownloads"),
          },
        ],
      },
      {
        title: t("settings.group.networkFolders"),
        note: t("settings.note.networkFolders"),
        rows: [
          {
            id: "network-servers",
            icon: Cloud,
            title: t("settings.row.connectedServers"),
            control: (
              <SettingsButton onClick={() => navigate({ name: "settings", param: "network-servers" })}>{t("settings.action.manage")}</SettingsButton>
            ),
          },
        ],
      },
      {
        title: t("settings.group.addons"),
        note: t("settings.note.addons"),
        rows: [
          {
            id: "addon-sources",
            icon: LinkSimple,
            title: t("settings.row.installedAddons"),
            control: <SettingsButton onClick={() => navigate({ name: "settings", param: "add-on-sources" })}>{t("settings.action.manage")}</SettingsButton>,
          },
          {
            id: "jiosaavn-catalogue",
            icon: MusicNote,
            title: t("settings.row.jiosaavn"),
            note: t("settings.note.jiosaavn"),
            toggle: flag(s, "jiosaavnEnabled"),
          },
        ],
      },
    ],
  };
}

function dataCategory({ settings: s }: BuildContext): SettingsCategory {
  return {
    id: "data",
    label: t("settings.category.data"),
    icon: Database,
    groups: [
      {
        title: t("settings.group.privacy"),
        rows: [
          {
            id: "pause-listening-history",
            icon: PauseCircle,
            title: t("settings.row.pauseListening"),
            note: t("settings.note.listeningPrivacy"),
            toggle: flag(s, "pauseListeningHistory"),
          },
          {
            id: "pause-search-history",
            icon: EyeSlash,
            title: t("settings.row.pauseSearch"),
            note: t("settings.note.searchPrivacy"),
            toggle: flag(s, "pauseSearchHistory"),
          },
        ],
      },
      {
        title: t("settings.group.backup"),
        rows: [
          {
            id: "export-data",
            icon: Export,
            title: t("settings.row.exportData"),
            note: t("settings.note.backupExport"),
            control: <SettingsButton onClick={() => void exportBackup()}>{t("settings.action.export")}</SettingsButton>,
          },
          {
            id: "import-data",
            icon: FileArrowDown,
            title: t("settings.row.importData"),
            note: t("settings.note.backupImport"),
            control: <SettingsButton onClick={confirmImportBackup}>{t("settings.action.import")}</SettingsButton>,
          },
        ],
      },
      {
        title: t("settings.group.deletion"),
        note: t("settings.erase.removes"),
        rows: [
          {
            id: "reset-app-data",
            icon: Trash,
            title: t("settings.erase.reset.title"),
            note: t("settings.erase.reset.keeps"),
            control: (
              <SettingsButton variant="danger" onClick={() => useErase.getState().open("reset")}>
                {t("settings.action.reset")}
              </SettingsButton>
            ),
          },
          {
            id: "disconnect-erase",
            icon: Trash,
            title: t("settings.erase.guest.title"),
            note: t("settings.erase.guest.keeps"),
            control: (
              <SettingsButton variant="danger" onClick={() => useErase.getState().open("guest")}>
                {t("settings.action.erase")}
              </SettingsButton>
            ),
          },
        ],
      },
    ],
  };
}

function updateControl({ state, check, install, restart, openPage }: UpdatesContext): ReactNode {
  switch (state.status) {
    case "available":
      if (state.route === "flathub") return undefined;
      return (
        <>
          {state.route === "inApp" && (
            <SettingsButton onClick={() => openPage(RELEASES_PAGE)}>
              {t("settings.action.releaseNotes")}
            </SettingsButton>
          )}
          <SettingsButton variant="primary" onClick={() => install()}>
            {actionLabel(state.route)}
          </SettingsButton>
        </>
      );
    case "ready":
      return (
        <SettingsButton variant="primary" onClick={() => restart()}>
          {t("settings.action.restartUpdate")}
        </SettingsButton>
      );
    case "downloading":
      return undefined;
    case "checking":
      return <SettingsButton disabled>{t("settings.action.checkUpdates")}</SettingsButton>;
    default:
      if (state.route === "flathub") return undefined;
      return <SettingsButton onClick={() => check()}>{t("settings.action.checkUpdates")}</SettingsButton>;
  }
}

function aboutCategory({ settings: s, version, updates, platform, navigate }: BuildContext): SettingsCategory {
  const android = platform === "android";
  const copy = updateCopy(updates.state);
  return {
    id: "about",
    label: t("settings.category.about"),
    icon: Info,
    groups: [
      { rows: [], body: <AboutHeader version={version} onLicense={() => updates.openPage(LICENSE_URL)} /> },
      { title: t("settings.about.makerHeading"), rows: [], body: <AboutMaker onOpen={() => updates.openPage(GITHUB_URL)} onWebsite={() => updates.openPage(WEBSITE_URL)} /> },
      {
        rows: [
          {
            id: "updates",
            icon: CloudArrowDown,
            title: android ? t("settings.about.updates") : copy.title,
            note: android ? undefined : copy.note,
            control: android ? <AndroidUpdateControl current={version} /> : updateControl(updates),
          },
          ...(android
            ? [
                {
                  id: "auto-update-check",
                  icon: ArrowClockwise,
                  title: t("settings.row.autoCheck"),
                  note: t("settings.note.autoCheck"),
                  toggle: flag(s, "autoUpdateCheck"),
                },
              ]
            : []),
          {
            id: "website",
            icon: Globe,
            searchTerms: ["website"],
            title: t("settings.about.appDownloads"),
            note: t("settings.about.appDownloadsNote"),
            control: <SettingsButton onClick={() => updates.openPage(DOWNLOAD_PAGE)}>{t("settings.action.open")}</SettingsButton>,
          },
          {
            id: "crash-logs",
            icon: FileText,
            title: t("settings.row.crashLogs"),
            note: t("settings.note.crashLogs"),
            control: <SettingsButton onClick={() => navigate({ name: "settings", param: "crash-logs" })}>{t("settings.action.viewLogs")}</SettingsButton>,
          },
        ],
      },
    ],
  };
}

const ANDROID_HIDDEN_ROWS = new Set([
  "crossfade",
  "automix",
  "gapless",
  "skip-silence",
  "stats-for-nerds",
  "close-to-tray",
  "output-device",
  "volume-leveling",
  "prevent-clipping",
  "reduce-transparency",
  "hide-volume-bar",
  "download-folder",
  "export-downloads",
  "discord-rich-presence",
]);

function forPlatform(categories: SettingsCategory[], platform: Platform): SettingsCategory[] {
  if (platform !== "android") return categories;
  return categories.map((category) => ({
    ...category,
    groups: category.groups
      .map((group) => ({
        ...group,
        rows: group.rows.filter((row) => !ANDROID_HIDDEN_ROWS.has(row.id)),
      }))
      .filter((group) => group.rows.length > 0 || group.body !== undefined),
  }));
}

export function buildCategories(context: BuildContext): SettingsCategory[] {
  return forPlatform(
    [
      playbackCategory(context),
      soundCategory(context),
      lyricsCategory(context),
      displayCategory(context),
      libraryCategory(context),
      dataCategory(context),
      aboutCategory(context),
    ],
    context.platform,
  );
}
