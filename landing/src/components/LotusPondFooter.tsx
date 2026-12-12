import { useRef } from "react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import footerMeadowBg from "../assets/footer-meadow-bg.jpg";
import footerFlowersFg from "../assets/footer-flowers-fg.png";
import heroMountainsMobile from "../assets/hero-mountains-mobile.jpg";
import heroFlowersMobileFg from "../assets/hero-flowers-mobile-fg.png";
import { SideFlowerBranch } from "./SideFlowerBranch";
import { Wordmark3D } from "./Wordmark3D";

type LotusPondFooterProps = {
  githubUrl: string;
};

export function LotusPondFooter({ githubUrl }: LotusPondFooterProps) {
  const stageRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ["start end", "end end"],
  });
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 105,
    damping: 24,
    restDelta: 0.001,
  });

  // Mirror of hero parallax: distant sky settles subtly, foreground flowers gently scale flush from bottom,
  // and the large 3D `noice` wordmark rises and tilts upright out from behind the flower meadow.
  const bgScale = useTransform(smoothProgress, [0, 1], [1.05, 1.01]);
  const fgScale = useTransform(smoothProgress, [0, 1], [1.0, 1.07]);
  const wordmarkY = useTransform(smoothProgress, [0.04, 0.8], ["28vh", "0vh"]);
  const wordmarkScale = useTransform(smoothProgress, [0.04, 0.8], [0.88, 1]);
  const wordmarkRotateX = useTransform(smoothProgress, [0.04, 0.8], [22, 0]);

  return (
    <footer className="relative z-40 border-t border-[#172116]/10 bg-[#FAF8F2]">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-5 text-center text-xs text-[#6B7566] sm:flex-row sm:px-10 sm:py-6 sm:text-left">
        <span>© 2026 Noice · Crafted by Pray</span>
        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
          <a href="#advantages" className="transition-colors hover:text-[#172116]">
            Advantages
          </a>
          <a href="#capabilities" className="transition-colors hover:text-[#172116]">
            Audio &amp; UI
          </a>
          <a href="#downloads" className="transition-colors hover:text-[#172116]">
            Releases
          </a>
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            className="transition-colors hover:text-[#172116]"
          >
            GitHub
          </a>
        </div>
      </div>

      {/* 3-Layer Parallax Meadow Finale: Misty Sky/Sun (z-0) -> Rising 3D `noice` (z-10) -> Foreground Flowers (z-20) */}
      <div
        ref={stageRef}
        style={{ perspective: "1100px" }}
        className="relative h-[54vh] min-h-[360px] max-h-[760px] w-full overflow-hidden bg-[#FAF8F2] sm:h-[64vh] sm:min-h-[420px]"
      >
        {/* Soft seam blending section background into the cream meadow sky */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-30 h-16 bg-gradient-to-b from-[#FAF8F2] via-[#FAF8F2]/55 to-transparent sm:h-20"
        />
        <SideFlowerBranch
          side="right"
          flipY
          variant="morning-glory"
          speed="sway-slow"
          size="sm"
          showOnMobile
          className="-top-2 z-30"
        />
        <SideFlowerBranch
          side="left"
          flipY
          variant="meadow"
          speed="sway"
          size="sm"
          showOnMobile
          className="top-2 z-30"
        />

        {/* Layer 1 (Back): Cream sky, golden sun, birds & misty distant ridge */}
        <motion.div
          style={{ scale: bgScale }}
          className="pointer-events-none absolute inset-0 z-0 origin-bottom will-change-transform"
        >
          <img
            src={heroMountainsMobile}
            alt="Warm sunlit sky and misty meadow hills"
            className="block h-full w-full object-cover object-bottom select-none sm:hidden"
          />
          <img
            src={footerMeadowBg}
            alt="Warm sunlit sky and misty meadow hills"
            className="hidden h-full w-full object-cover object-bottom select-none sm:block"
          />
        </motion.div>

        {/* Layer 2 (Mid): Compact capitalized 3D bush `NOICE` rising between the bottom meadow and upper corner blooms on mobile, resting along the ridge on desktop */}
        <motion.div
          style={{ y: wordmarkY, scale: wordmarkScale, rotateX: wordmarkRotateX }}
          className="pointer-events-none absolute inset-x-0 bottom-[49%] z-10 flex origin-bottom flex-col items-center px-2 text-center will-change-transform sm:bottom-[5.5vh]"
        >
          <Wordmark3D
            as="p"
            label="NOICE"
            className="text-[22vw] tracking-[-0.04em] sm:text-[min(18vw,27vh)]"
          />
        </motion.div>

        {/* Layer 3 (Front): Foreground sunflowers, pink lilies, purple tulips & green slopes */}
        <motion.div
          style={{ scale: fgScale }}
          className="pointer-events-none absolute inset-0 z-20 origin-bottom will-change-transform"
        >
          <img
            src={heroFlowersMobileFg}
            alt="Sunflowers, pink lilies, purple tulips, and wild daisies"
            className="block h-full w-full object-cover object-bottom select-none sm:hidden"
          />
          <img
            src={footerFlowersFg}
            alt="Sunflowers, pink lilies, purple tulips, and wild daisies"
            className="hidden h-full w-full object-cover object-bottom select-none sm:block"
          />
        </motion.div>
      </div>
    </footer>
  );
}
