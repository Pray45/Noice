import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DURATION_MS, EASE_IN, fade, gate, reducedMotion } from "../lib/motion";

export function SkeletonFade({ show, children }: { show: boolean; children: ReactNode }) {
  const reduced = reducedMotion();
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {show && (
        <motion.div key="skeleton" exit={{ opacity: 0, transition: { duration: DURATION_MS.instant / 1000, ease: EASE_IN } }} transition={gate(reduced, fade)}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SkeletonSwap({ loading, skeleton, children }: { loading: boolean; skeleton: ReactNode; children: ReactNode }) {
  const reduced = reducedMotion();
  const [startedLoading] = useState(loading);
  return (
    <div className="relative">
      <SkeletonFade show={loading}>{skeleton}</SkeletonFade>
      {!loading && (
        <motion.div
          initial={startedLoading ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={gate(reduced, startedLoading ? { ...fade, delay: DURATION_MS.instant / 1000 } : fade)}
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}
