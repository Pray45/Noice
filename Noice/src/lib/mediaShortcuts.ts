import { isTauri } from "@tauri-apps/api/core";
import { ANDROID } from "./androidPlayback";
import { useSettings } from "../stores/settings";

export type ShortcutAction = "playPause" | "next" | "previous" | "volumeUp" | "volumeDown";

export type ShortcutBindings = Record<ShortcutAction, string>;

const DEFAULT_BINDINGS: ShortcutBindings = {
  playPause: "Ctrl+Alt+Space",
  next: "Ctrl+Alt+Right",
  previous: "Ctrl+Alt+Left",
  volumeUp: "Ctrl+Alt+Up",
  volumeDown: "Ctrl+Alt+Down",
};

const registered = new Set<string>();
const reported = new Set<string>();
const MOBILE = typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

type ShortcutApi = {
  register: (shortcut: string, handler: () => void) => Promise<void>;
  unregister: (shortcut: string) => Promise<void>;
};

function shortcutSettings(state: unknown): { enabled: boolean; bindings: ShortcutBindings } {
  if (typeof state !== "object" || state === null) return { enabled: true, bindings: DEFAULT_BINDINGS };
  const record = state as Record<string, unknown>;
  const raw = record.shortcutBindings;
  const bindings = typeof raw === "object" && raw !== null ? raw as Partial<ShortcutBindings> : {};
  return {
    enabled: record.mediaShortcuts !== false,
    bindings: {
      playPause: typeof bindings.playPause === "string" ? bindings.playPause : DEFAULT_BINDINGS.playPause,
      next: typeof bindings.next === "string" ? bindings.next : DEFAULT_BINDINGS.next,
      previous: typeof bindings.previous === "string" ? bindings.previous : DEFAULT_BINDINGS.previous,
      volumeUp: typeof bindings.volumeUp === "string" ? bindings.volumeUp : DEFAULT_BINDINGS.volumeUp,
      volumeDown: typeof bindings.volumeDown === "string" ? bindings.volumeDown : DEFAULT_BINDINGS.volumeDown,
    },
  };
}

export function volumeAfterShortcut(volume: number, direction: 1 | -1): number {
  return Math.min(1, Math.max(0, volume + direction * 0.05));
}

async function action(action: ShortcutAction): Promise<void> {
  const { usePlayer } = await import("../stores/player");
  const player = usePlayer.getState();
  if (action === "playPause") player.toggle();
  else if (action === "next") player.next(true);
  else if (action === "previous") player.prev();
  else player.setVolume(volumeAfterShortcut(player.volume, action === "volumeUp" ? 1 : -1));
}

function report(shortcut: string, error: unknown): void {
  if (reported.has(shortcut)) return;
  reported.add(shortcut);
  console.warn(`[noice] global shortcut unavailable: ${shortcut}`, error);
}

export async function syncMediaShortcuts(state: unknown = useSettings.getState()): Promise<void> {
  if (ANDROID || MOBILE || !isTauri()) return;
  const { register, unregister } = await import("@tauri-apps/plugin-global-shortcut") as ShortcutApi;
  const next = shortcutSettings(state);
  for (const shortcut of registered) {
    await unregister(shortcut).catch((error: unknown) => report(shortcut, error));
  }
  registered.clear();
  if (!next.enabled) return;
  for (const [actionName, shortcut] of Object.entries(next.bindings) as [ShortcutAction, string][]) {
    if (shortcut.trim() === "") continue;
    try {
      await register(shortcut, () => void action(actionName));
      registered.add(shortcut);
    } catch (error) {
      report(shortcut, error);
    }
  }
}

useSettings.subscribe((state, previous) => {
  const before = shortcutSettings(previous);
  const after = shortcutSettings(state);
  if (before.enabled !== after.enabled || JSON.stringify(before.bindings) !== JSON.stringify(after.bindings)) {
    void syncMediaShortcuts(state);
  }
});

