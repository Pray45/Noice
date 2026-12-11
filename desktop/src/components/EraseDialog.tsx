import { useEffect, useId, useRef, useState } from "react";
import { motion, type Transition } from "motion/react";
import { useT, t } from "../lib/i18n";
import { runErase, type EraseOptions, type EraseStage, type EraseSteps } from "../lib/disconnect";
import { bridgeSteps, resetStoresAfterErase, useErase, type EraseMode } from "../stores/erase";
import { useUI } from "../stores/ui";
import { DURATION_MS, EASE_OUT, fade, reducedMotion } from "../lib/motion";

const panelIn: Transition = { duration: DURATION_MS.dialogIn / 1000, ease: EASE_OUT };
const scrimIn: Transition = { duration: DURATION_MS.reading / 1000, ease: EASE_OUT };

type Props = {
  steps?: EraseSteps;
  onErased?: () => void;
};

type Phase = "confirm" | "working" | "remote-failed" | "local-failed";

function optionsFor(mode: EraseMode, downloads: boolean): EraseOptions {
  if (mode === "guest") return { scope: "computer", deleteYoutubePlaylists: false, deleteDownloads: downloads };
  return { scope: "reset", deleteYoutubePlaylists: false, deleteDownloads: false };
}

function remoteText() {
  return t("settings.erase.remoteFailed");
}

const BUTTON =
  "hit-area h-9 rounded-xl px-4 text-meta font-medium motion-safe:transition-[opacity,color,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-[var(--disabled-opacity)]";
const SECONDARY = `${BUTTON} text-ink-2 hover:bg-hover hover:text-ink-1`;
const DANGER = `${BUTTON} bg-danger text-white hover:opacity-90`;
const CHECKBOX = "hit-area h-4 w-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

type PanelProps = { mode: EraseMode; steps: EraseSteps; onErased: () => void };

function ErasePanel({ mode, steps, onErased }: PanelProps) {
  useT();
  const close = useErase((state) => state.close);
  const copyKey = `settings.erase.${mode === "reset" ? "reset" : "guest"}` as const;
  const titleId = useId();
  const bodyId = useId();
  const [phase, setPhase] = useState<Phase>("confirm");
  const [step, setStep] = useState("");
  const [downloads, setDownloads] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const reduced = reducedMotion();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );

  useEffect(() => {
    cancelRef.current?.focus();
    const returnFocus = opener.current;
    return () => returnFocus?.focus();
  }, []);

  function dismiss() {
    if (phase === "working") return;
    if (phase !== "confirm") void steps.resumeSync().catch(() => undefined);
    close();
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'),
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const current = document.activeElement;
      if (event.shiftKey && (current === first || !panel.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && current === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  });

  async function run(options: EraseOptions, from: EraseStage) {
    setPhase("working");
    const outcome = await runErase(steps, options, from, setStep);
    if (outcome.ok) {
      useUI.getState().toast(t(`${copyKey}.done`), "info");
      close();
      onErased();
      return;
    }
    setPhase(outcome.stage === "local" ? "local-failed" : "remote-failed");
  }

  const working = phase === "working";
  const options = optionsFor(mode, downloads);

  return (
    <div className="fixed inset-0 z-[120] grid place-items-center">
      <motion.div
        className="absolute inset-0"
        style={{ background: "rgb(var(--scrim) / var(--scrim-alpha))" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={reduced ? fade : scrimIn}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) dismiss();
        }}
      />
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className="glass-strong relative max-h-[calc(100dvh-48px)] w-[min(460px,calc(100vw-48px))] overflow-y-auto rounded-2xl p-6 outline-none"
        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
        animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
        transition={reduced ? fade : panelIn}
      >
        <h2 id={titleId} className="font-display text-lg font-bold text-danger-text">
          {working ? t("settings.erase.working") : t(`${copyKey}.confirmTitle`)}
        </h2>
        <p id={bodyId} className="mt-1.5 text-meta leading-relaxed text-ink-2">
          {working ? t("settings.erase.keepOpen") : `${t("settings.erase.confirmRemoves")} ${t(`${copyKey}.confirmBody`)}`}
        </p>

        {phase === "confirm" && mode !== "reset" && (
          <div className="mt-4 space-y-2.5">
            <label className="flex items-center gap-2.5 text-meta text-ink-1">
              <input
                type="checkbox"
                checked={downloads}
                onChange={(event) => setDownloads(event.target.checked)}
                className={CHECKBOX}
              />
              {t("settings.erase.deleteDownloads")}
            </label>
          </div>
        )}

        {working && step && (
          <p role="status" aria-live="polite" className="mt-4 text-meta text-ink-2">
            {step}
          </p>
        )}

        {(phase === "remote-failed" || phase === "local-failed") && (
          <p role="alert" className="mt-4 text-meta text-danger-text">
            {phase === "local-failed"
              ? t("settings.erase.localFailed")
              : remoteText()}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-end gap-2">
          <button ref={cancelRef} type="button" onClick={dismiss} disabled={working} className={SECONDARY}>
            {t("dialog.cancel")}
          </button>
          {phase === "confirm" && (
            <button type="button" onClick={() => void run(options, "remote")} className={DANGER}>
              {t(`${copyKey}.title`)}
            </button>
          )}
          {working && (
            <button type="button" disabled className={DANGER}>
              {t("settings.erase.working")}
            </button>
          )}
          {phase === "remote-failed" && (
            <button type="button" onClick={() => void run(options, "remote")} className={DANGER}>
              {t("dialog.retry")}
            </button>
          )}
          {phase === "local-failed" && (
            <button type="button" onClick={() => void run(options, "local")} className={DANGER}>
              {t("settings.erase.retryLocal")}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export function EraseDialog({ steps, onErased = resetStoresAfterErase }: Props) {
  const mode = useErase((state) => state.mode);
  if (!mode) return null;
  return <ErasePanel key={mode} mode={mode} steps={steps ?? bridgeSteps()} onErased={onErased} />;
}
