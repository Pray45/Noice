import { platform, playerSetSystemBars } from "./bridge";

export type ThemeMode = "dark" | "light" | "system";
export type DesktopScheme = "dark" | "light" | "none";
export type AccentSetting = "default" | "system" | `#${string}`;

export function contrastTextFor(hex: string): "light" | "dark" {
  const value = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(value)) return "light";
  const channels = [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2] > 0.179 ? "dark" : "light";
}

function rgbChannels(hex: string): string | null {
  const value = hex.replace("#", "");
  return /^[0-9a-f]{6}$/i.test(value)
    ? [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16)).join(" ")
    : null;
}

function accentValue(accent: AccentSetting, root: HTMLElement): string {
  if (accent !== "system") return accent;
  const probe = document.createElement("span");
  probe.style.color = "AccentColor";
  root.appendChild(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  const channels = value.match(/\d+(?:\.\d+)?/g);
  return channels && channels.length >= 3
    ? `#${channels.slice(0, 3).map((channel) => Math.round(Number(channel)).toString(16).padStart(2, "0")).join("")}`
    : "";
}

export function applyAccent(accent: AccentSetting): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.accent = accent;
  if (accent === "default") {
    root.style.removeProperty("--accent");
    root.style.removeProperty("--primary");
    root.style.removeProperty("--on-accent");
    root.style.removeProperty("--on-primary");
    return;
  }
  const selected = accentValue(accent, root);
  const channels = rgbChannels(selected);
  if (!channels) return;
  const onAccent = contrastTextFor(selected) === "dark" ? "28 28 30" : "255 255 255";
  root.style.setProperty("--accent", channels);
  root.style.setProperty("--primary", channels);
  root.style.setProperty("--on-accent", onAccent);
  root.style.setProperty("--on-primary", onAccent);
}

const systemPreference = window.matchMedia("(prefers-color-scheme: dark)");
let removeSystemListener: (() => void) | undefined;

function syncSystemBars(dark: boolean) {
  if (platform === "android") void playerSetSystemBars(dark).catch(() => {});
}

export function applyTheme(mode: ThemeMode, desktop: DesktopScheme = "none") {
  removeSystemListener?.();
  removeSystemListener = undefined;

  const root = document.documentElement;
  if (mode !== "system") {
    root.dataset.theme = mode;
    syncSystemBars(mode === "dark");
    return;
  }

  if (desktop !== "none") {
    root.dataset.theme = desktop;
    syncSystemBars(desktop === "dark");
    return;
  }

  root.dataset.theme = "system";
  syncSystemBars(systemPreference.matches);
  const onChange = () => {
    root.dataset.theme = systemPreference.matches ? "dark" : "light";
    syncSystemBars(systemPreference.matches);
  };
  systemPreference.addEventListener("change", onChange);
  removeSystemListener = () => systemPreference.removeEventListener("change", onChange);
}
