import { isTauri } from "@tauri-apps/api/core";
import type { Platform } from "./bridge";

export function hasCaptionButtons(platform: Platform): boolean {
  return isTauri() && (platform === "windows" || platform === "linux");
}

export function usesNativeMediaControls(platform: Platform): boolean {
  return platform === "windows" || platform === "linux" || platform === "macos";
}

export function deviceNoun(platform: Platform): "phone" | "computer" {
  return platform === "android" ? "phone" : "computer";
}
