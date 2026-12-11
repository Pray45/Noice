import { useSyncExternalStore } from "react";
import type { Transition } from "motion/react";

export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];
export const EASE_IN_OUT: [number, number, number, number] = [0.42, 0, 0.58, 1];

export const DURATION_MS = {
  instant: 100,
  quick: 175,
  fade: 100,
  picker: 175,
  pickerOut: 120,
  swap: 175,
  reading: 175,
  settle: 400,
  eq: 420,
  sheen: 500,
  spin: 850,
  intro: 175,
  press: 100,
  pageIn: 275,
  standardOut: 190,
  reveal: 275,
  hover: 175,
  nowPlayingExit: 190,
  roll: 400,
  rollOut: 280,
  dialogIn: 175,
  dialogOut: 120,
  canvasFade: 275,
  lyricFocus: 175,
  lyricFocusReduced: 100,
  lyricWordLift: 175,
  lyricScroll: 275,
  queue: 400,
  progress: 275,
  toastOut: 120,
  introAppend: 175,
  countUp: 400,
  flight: 400,
  swipeArrow: 275,
} as const;

export type DurationName = keyof typeof DURATION_MS;

export const LOOPING_DURATIONS: readonly DurationName[] = ["eq", "sheen", "spin"];

export const MOTION_MAX_MS = 500;

export const SPRING_SHEET: Transition = { type: "spring", stiffness: 400, damping: 40, mass: 1 };
export const SPRING_GESTURE: Transition = { type: "spring", stiffness: 300, damping: 35, mass: 1 };
export const SPRING_CONTROL: Transition = { type: "spring", stiffness: 440, damping: 42, mass: 1 };
export const STRETCH_MAX_SCALE = 0.08;
export const STRETCH_DISTANCE_PX = 600;
export const STRETCH_LOCK_PX = 8;
export const MS_PRESS_OUT = 120;
export const MS_FADE = 100;
export const MS_IMAGE = 175;

export const INTRO_READY_CAP_MS = 6000;
export const INTRO_POLL_MS = 50;

export function motionVars(reduced: boolean): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const name of Object.keys(DURATION_MS) as DurationName[]) {
    vars[`--dur-${name}`] = `${reduced ? 0 : DURATION_MS[name]}ms`;
  }
  return vars;
}

export const glide: Transition = SPRING_GESTURE;
export const settle: Transition = SPRING_CONTROL;

export const quick: Transition = { duration: DURATION_MS.quick / 1000, ease: EASE_OUT };
export const fade: Transition = { duration: DURATION_MS.fade / 1000, ease: EASE_OUT };
export const canvasFade: Transition = { duration: DURATION_MS.canvasFade / 1000, ease: EASE_OUT };
export const swap: Transition = { duration: DURATION_MS.swap / 1000, ease: EASE_OUT };
export const instant: Transition = { duration: 0 };
export const pickerIn: Transition = { duration: DURATION_MS.picker / 1000, ease: EASE_OUT };
export const pickerOut: Transition = { duration: DURATION_MS.pickerOut / 1000, ease: EASE_IN };
export const introFade: Transition = { duration: DURATION_MS.intro / 1000, ease: EASE_OUT };
export const nowPlayingExit: Transition = { duration: DURATION_MS.nowPlayingExit / 1000, ease: EASE_IN };

export function gate<T extends Transition>(reduced: boolean, t: T): Transition {
  return reduced ? instant : t;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
let mediaFn: typeof window.matchMedia | undefined;
let mediaList: MediaQueryList | null = null;

function systemReducesMotion(): boolean {
  if (typeof window.matchMedia !== "function") return false;
  if (window.matchMedia !== mediaFn) {
    mediaFn = window.matchMedia;
    mediaList = window.matchMedia(REDUCED_MOTION_QUERY) ?? null;
  }
  return mediaList?.matches ?? false;
}

export function reducedMotion(): boolean {
  return document.documentElement.classList.contains("reduce-motion") || systemReducesMotion();
}


function subscribeReducedMotion(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const media = window.matchMedia?.(REDUCED_MOTION_QUERY);
  media?.addEventListener?.("change", onChange);
  return () => {
    observer.disconnect();
    media?.removeEventListener?.("change", onChange);
  };
}

export function useMotionReduced(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, reducedMotion);
}

export const phoneSnappy: Transition = SPRING_CONTROL;
export const phoneSmooth: Transition = SPRING_GESTURE;
export const phoneShared: Transition = SPRING_GESTURE;
export const nowPlayingEnter = phoneShared;

export const PHONE_MS = {
  scrim: 175,
  tab: 175,
  navFade: 100,
  artOut: 120,
  press: 100,
  likeHold: 275,
  likeFade: 175,
  likeBeat: 100,
} as const;

export function phoneTween(ms: number): Transition {
  return { duration: ms / 1000, ease: EASE_OUT };
}

export function phoneTransition(reduced: boolean, spring: Transition): Transition {
  return reduced ? fade : spring;
}

export const toastStack: Transition = SPRING_GESTURE;
export const toastOut: Transition = { duration: DURATION_MS.toastOut / 1000, ease: EASE_IN };
export const progressFill: Transition = { duration: DURATION_MS.progress / 1000, ease: EASE_OUT };

export const artPauseSpring: Transition = SPRING_GESTURE;
export const scrubSpring: Transition = SPRING_SHEET;
export const coverSnapSpring: Transition = SPRING_SHEET;
export const QUEUE_EASE: [number, number, number, number] = EASE_IN_OUT;
export const pressIn: Transition = { duration: PHONE_MS.press / 1000, ease: EASE_OUT };

export const MARQUEE = { pxPerS: 26, gapPx: 48, restS: 5, artistDelayS: 3 } as const;

export const PRESS_SCALE = 0.97;

export function pressTap(reduced: boolean) {
  return reduced ? undefined : { scale: PRESS_SCALE, transition: pressIn };
}
