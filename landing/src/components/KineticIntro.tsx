import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";

type KineticIntroProps = {
  onComplete: () => void;
};

type Stage = "enter" | "pluck" | "drag" | "drop" | "settle" | "exit";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function KineticIntro({ onComplete }: KineticIntroProps) {
  const wordRef = useRef<HTMLDivElement>(null);
  const oRef = useRef<HTMLSpanElement>(null);
  const iRef = useRef<HTMLSpanElement>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [coords, setCoords] = useState({ oX: 72, iX: 138, ready: false });
  const [stage, setStage] = useState<Stage>("enter");

  useLayoutEffect(() => {
    const measure = () => {
      const wordEl = wordRef.current;
      const oEl = oRef.current;
      const iEl = iRef.current;
      if (!wordEl || !oEl || !iEl) return;

      const wordRect = wordEl.getBoundingClientRect();
      const oRect = oEl.getBoundingClientRect();
      const iRect = iEl.getBoundingClientRect();

      setCoords({
        oX: oRect.left - wordRect.left + oRect.width * 0.5,
        iX: iRect.left - wordRect.left + iRect.width * 0.5,
        ready: true,
      });
    };

    measure();
    document.fonts?.ready?.then(measure);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStage("pluck"), 280),
      window.setTimeout(() => setStage("drag"), 620),
      window.setTimeout(() => setStage("drop"), 1020),
      window.setTimeout(() => setStage("settle"), 1400),
      window.setTimeout(() => setStage("exit"), 1620),
      window.setTimeout(() => onCompleteRef.current(), 2020),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  const { oX, iX } = coords;
  const noteVisible = stage === "pluck" || stage === "drag" || stage === "drop";
  const showO = stage !== "pluck";
  const showI = stage !== "drag";

  const noteX = stage === "drag" || stage === "drop" ? iX : oX;
  const noteY =
    stage === "pluck" ? -7 : stage === "drag" ? -3 : stage === "drop" ? 42 : 0;

  const cursorX =
    stage === "enter"
      ? oX + 4
      : stage === "pluck"
        ? oX + 5
        : stage === "drag"
          ? iX + 5
          : iX + 18;

  const cursorY =
    stage === "enter"
      ? 4
      : stage === "pluck"
        ? -2
        : stage === "drag"
          ? 2
          : -10;

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 1 }}
      animate={stage === "exit" ? { opacity: 0 } : { opacity: 1 }}
      transition={{ duration: 0.36, ease: EASE_OUT }}
      className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-[#FAF8F2]"
    >
      <motion.div
        ref={wordRef}
        initial={{ opacity: 0, y: 8 }}
        animate={
          stage === "exit"
            ? { opacity: 0, y: -12 }
            : { opacity: 1, y: 0 }
        }
        transition={{ duration: 0.3, ease: EASE_OUT }}
        className="relative inline-flex select-none items-baseline font-sans text-[clamp(3.6rem,10vw,6.4rem)] leading-none font-normal tracking-[-0.03em] text-[#172116]"
      >
        {/* n */}
        <span className="inline-block">n</span>

        {/* o — briefly plucks into a music note, then springs back */}
        <motion.span
          ref={oRef}
          animate={
            showO
              ? { opacity: 1, scale: stage === "drag" ? [0.82, 1.06, 1] : 1 }
              : { opacity: 0, scale: 0.85 }
          }
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="inline-block"
        >
          o
        </motion.span>

        {/* i — replaced cleanly while dragged note lands on top */}
        <motion.span
          ref={iRef}
          animate={
            showI
              ? {
                  opacity: 1,
                  scaleY: stage === "drop" ? [0.75, 1.08, 1] : 1,
                }
              : { opacity: 0, scaleY: 0.8 }
          }
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className="inline-block origin-bottom"
        >
          i
        </motion.span>

        {/* c — elastic pop upward as the dropped note falls away */}
        <motion.span
          animate={
            stage === "drop"
              ? { y: [0, -24, 0], rotate: [0, -7, 0] }
              : { y: 0, rotate: 0 }
          }
          transition={{ duration: 0.36, ease: EASE_OUT }}
          className="inline-block"
        >
          c
        </motion.span>

        {/* e — subtle follow-through bounce */}
        <motion.span
          animate={
            stage === "drop"
              ? { y: [0, -10, 0] }
              : { y: 0 }
          }
          transition={{ duration: 0.36, delay: 0.04, ease: EASE_OUT }}
          className="inline-block"
        >
          e
        </motion.span>

        {/* Plucked hand-drawn-style musical quarter note traveling from `o` to `i` and dropping */}
        {coords.ready && (
          <motion.div
            initial={false}
            animate={{
              opacity: noteVisible ? (stage === "drop" ? 0 : 1) : 0,
              x: noteX,
              y: noteY,
              scale: stage === "pluck" ? 1.06 : stage === "drop" ? 0.84 : 1,
              rotate: stage === "drop" ? 26 : stage === "drag" ? -4 : 0,
            }}
            transition={{
              x: { duration: stage === "drag" ? 0.36 : 0.16, ease: EASE_OUT },
              y: { duration: stage === "drop" ? 0.38 : 0.24, ease: EASE_OUT },
              opacity: { duration: stage === "drop" ? 0.34 : 0.14 },
              rotate: { duration: 0.32, ease: EASE_OUT },
            }}
            style={{ bottom: "0.06em", left: "-0.34em" }}
            className="pointer-events-none absolute h-[0.95em] w-[0.68em]"
          >
            <svg viewBox="0 0 36 56" fill="none" className="h-full w-full overflow-visible">
              {/* Crisp upright stem matching the tall note silhouette */}
              <path
                d="M24 44 L24 5"
                stroke="#172116"
                strokeWidth="4.4"
                strokeLinecap="round"
              />
              {/* Tilted notehead sitting at the x-height baseline */}
              <ellipse
                cx="15"
                cy="45"
                rx="9.2"
                ry="6.6"
                transform="rotate(-20 15 45)"
                fill="#172116"
              />
            </svg>
          </motion.div>
        )}

        {/* Crisp pointer cursor gliding in, clicking `o`, dragging across to `i`, and lifting off */}
        {coords.ready && (
          <motion.div
            initial={{ opacity: 0, x: oX + 34, y: 34, scale: 1 }}
            animate={{
              opacity: stage === "settle" || stage === "exit" ? 0 : 1,
              x: cursorX,
              y: cursorY,
              scale: stage === "pluck" ? [1, 0.82, 0.94] : stage === "drag" ? 0.94 : 1,
            }}
            transition={{
              x: { duration: stage === "drag" ? 0.36 : 0.26, ease: EASE_OUT },
              y: { duration: 0.24, ease: EASE_OUT },
              opacity: { duration: 0.22 },
              scale: { duration: 0.24 },
            }}
            style={{ bottom: "-0.16em", left: 0 }}
            className="pointer-events-none absolute h-[0.46em] w-[0.46em] drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
          >
            <svg viewBox="0 0 28 28" fill="none" className="h-full w-full overflow-visible">
              <path
                d="M4 2.5 L4 22 L9.5 16.8 L13.4 24.8 L16.6 23.3 L12.7 15.3 L20.2 15.3 Z"
                fill="#FFFFFF"
                stroke="#172116"
                strokeWidth="2.1"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
        )}
      </motion.div>
    </motion.div>
  );
}
