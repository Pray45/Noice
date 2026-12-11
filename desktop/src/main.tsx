import React from "react";
import ReactDOM from "react-dom/client";
import { SessionGate } from "./components/SessionGate";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "@fontsource-variable/inter";
import "@fontsource-variable/instrument-sans";
import "./index.css";
import { audioOutputState, listenAudioOutputChanged, platform, playerAppReady, showMainWindow } from "./lib/bridge";
import { pause, setBlendHooks, setFailureHandler } from "./lib/audio";
import { audioOutputWatch, startOutputWatch } from "./lib/outputDevices";
import { startMediaSession } from "./lib/mediaSession";
import { startSmtc } from "./lib/smtc";
import { startDesktopAppearance } from "./lib/desktopAppearance";
import { usesNativeMediaControls } from "./lib/desktopPlatform";
import { startInsets } from "./lib/insets";
import { warmPlayback } from "./lib/prefetch";
import { PipApp } from "./pip/PipApp";
import { startPipSync } from "./pip/pipSync";
import { useLocalLibrary } from "./stores/localLibrary";
import { applyAppearance, useSettings } from "./stores/settings";
import { applyLanguageSetting } from "./lib/i18n";
import { MotionRoot } from "./components/MotionRoot";
import { refreshHtmlClasses, startHtmlClasses } from "./lib/htmlClasses";
import { installCrashReporting } from "./lib/crashReport";
import { finishBlend, nextBlendTarget, resumeQueueAfterHydration, skipFailedTrack, usePlayer } from "./stores/player";

applyAppearance(useSettings.getState());
useSettings.subscribe(applyAppearance);
applyLanguageSetting(useSettings.getState().language);
useSettings.subscribe((state) => applyLanguageSetting(state.language));
startHtmlClasses();
installCrashReporting();

const root = document.getElementById("root") as HTMLElement;
const isPip = new URLSearchParams(window.location.search).get("window") === "pip";

function mountPip() {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <ErrorBoundary>
        <PipApp />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
if (platform === "macos") {
  const onOutput = audioOutputWatch({ isPlaying: () => usePlayer.getState().playing, pause });
  const logOutputError = (error: unknown) => console.warn(`[noice] audio output watch unavailable: ${String(error)}`);
  void listenAudioOutputChanged(onOutput).catch(logOutputError);
  void audioOutputState().then(onOutput).catch(logOutputError);
}

function mountMain() {
  setBlendHooks({ upNext: nextBlendTarget, onComplete: finishBlend });
  setFailureHandler(skipFailedTrack);
  if (usesNativeMediaControls(platform)) startSmtc();
  else startMediaSession();
  if (platform === "linux") {
    startDesktopAppearance(() => {
      applyAppearance(useSettings.getState());
      refreshHtmlClasses();
    }).catch((error) =>
      console.warn(`[noice] desktop appearance unavailable: ${String(error)}`),
    );
  }
  if (platform === "windows") {
    startOutputWatch({
      isPlaying: () => usePlayer.getState().playing,
      pinned: () => useSettings.getState().audioSinkId,
      pause,
      unpin: () => useSettings.getState().setAudioSinkId(""),
    });
  }
  if (platform === "android") startInsets();
  void useLocalLibrary.getState().startupRescan();
  startPipSync();
  resumeQueueAfterHydration();
  warmPlayback();

  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <ErrorBoundary>
        <MotionRoot>
          <SessionGate />
        </MotionRoot>
      </ErrorBoundary>
    </React.StrictMode>,
  );

  requestAnimationFrame(() => requestAnimationFrame(() => void showMainWindow()));
  if (platform === "android") {
    requestAnimationFrame(() => requestAnimationFrame(() => void playerAppReady().catch(() => {})));
  }
}

if (isPip) mountPip();
else mountMain();

if (import.meta.env.DEV && !isPip && new URLSearchParams(window.location.search).has("inspect")) void import("./devTools").then((module) => module.mountDevTools());
