import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DURATION_MS, EASE_IN, fade, quick, reducedMotion } from "../../lib/motion";

export function SwapGlyph({ swapKey, children }: { swapKey: string; children: ReactNode }) {
  const reduced = reducedMotion();
  return (
    <span className="grid place-items-center">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={swapKey}
          className="col-start-1 row-start-1 grid place-items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: DURATION_MS.instant / 1000, ease: EASE_IN } }}
          transition={reduced ? fade : quick}
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
