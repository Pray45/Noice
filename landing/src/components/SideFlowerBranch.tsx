import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";

type SideFlowerBranchProps = {
  side: "left" | "right";
  flipY?: boolean;
  variant?: "clematis" | "morning-glory" | "meadow";
  speed?: "sway" | "sway-slow";
  size?: "md" | "sm";
  delayOffset?: number;
  showOnMobile?: boolean;
  className?: string;
};

const GROW_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function SideFlowerBranch({
  side,
  flipY = false,
  variant = "clematis",
  speed = "sway",
  size = "md",
  delayOffset = 0,
  showOnMobile = false,
  className = "",
}: SideFlowerBranchProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const inView = useInView(hostRef, { once: true, amount: 0.2 });
  const reducedMotion = useReducedMotion();

  const sizeClass =
    size === "sm"
      ? "h-[106px] w-[98px] sm:h-[138px] sm:w-[128px] xl:h-[150px] xl:w-[140px]"
      : "h-[126px] w-[118px] sm:h-[188px] sm:w-[176px] xl:h-[225px] xl:w-[210px]";
  const swayDuration = speed === "sway-slow" ? 8.8 : 6.2;

  const palette =
    variant === "morning-glory"
      ? {
          petalOuter: "#9C95E4",
          petalInner: "#FAF6EE",
          center: "#F4C752",
          bud: "#B7B1EE",
        }
      : variant === "meadow"
        ? {
            petalOuter: "#FAF6EB",
            petalInner: "#F4C94D",
            center: "#C87A19",
            bud: "#F5B82E",
          }
        : {
            petalOuter: "#F5D3DE",
            petalInner: "#E57D9F",
            center: "#F4C95D",
            bud: "#EC98B2",
          };

  const flipTransform = [
    side === "right" ? "scaleX(-1)" : "",
    flipY ? "scaleY(-1)" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      style={{
        transform: flipTransform || undefined,
      }}
      className={`pointer-events-none absolute select-none ${
        showOnMobile ? "block" : "hidden xl:block"
      } ${sizeClass} ${side === "left" ? "left-0" : "right-0"} ${className}`}
    >
      {/* Gentle wind sway pivoted cleanly from the screen-edge stem anchor */}
      <motion.div
        style={{ transformOrigin: "0% 52%" }}
        animate={
          inView && !reducedMotion
            ? {
                rotate: [0, 2.2, -1.1, 1.7, 0],
                y: [0, -3, 1.5, -2, 0],
              }
            : { rotate: 0, y: 0 }
        }
        transition={{
          duration: swayDuration,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="h-full w-full"
      >
        <svg viewBox="0 0 210 225" fill="none" className="h-full w-full overflow-visible">
          {/* Primary arched botanical stem growing inward from viewport edge */}
          <motion.path
            d="M -6 118 C 36 114, 72 92, 114 78 C 142 68, 166 72, 184 58"
            stroke="#4D681B"
            strokeWidth="2.8"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={inView ? { pathLength: 1 } : { pathLength: 0 }}
            transition={{ duration: 1.05, delay: delayOffset, ease: GROW_EASE }}
          />
          {/* Secondary upper curving twig */}
          <motion.path
            d="M 48 106 C 68 78, 92 52, 128 38"
            stroke="#5B7722"
            strokeWidth="2.1"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={inView ? { pathLength: 1 } : { pathLength: 0 }}
            transition={{ duration: 0.9, delay: 0.18 + delayOffset, ease: GROW_EASE }}
          />
          {/* Tertiary lower trailing stem */}
          <motion.path
            d="M 62 100 C 96 108, 124 128, 152 146"
            stroke="#6E8B2D"
            strokeWidth="1.9"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={inView ? { pathLength: 1 } : { pathLength: 0 }}
            transition={{ duration: 0.9, delay: 0.25 + delayOffset, ease: GROW_EASE }}
          />
          {/* Curly climbing spiral tendril */}
          <motion.path
            d="M 102 82 C 110 98, 128 96, 126 84 C 124 76, 114 79, 117 87"
            stroke="#86A740"
            strokeWidth="1.5"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={inView ? { pathLength: 1 } : { pathLength: 0 }}
            transition={{ duration: 0.75, delay: 0.45 + delayOffset, ease: GROW_EASE }}
          />

          {/* Staggered cordate & pointed meadow leaves along the branches */}
          {[
            {
              d: "M 28 113 C 20 92, 42 82, 48 104 C 42 110, 34 114, 28 113 Z",
              vein: "M 30 111 Q 38 102, 43 96",
              fill: "#5B7722",
              origin: "28px 113px",
              delay: 0.28,
            },
            {
              d: "M 76 74 C 60 58, 72 38, 92 56 C 90 66, 84 72, 76 74 Z",
              vein: "M 78 71 Q 81 60, 86 52",
              fill: "#7E9E36",
              origin: "76px 74px",
              delay: 0.38,
            },
            {
              d: "M 88 108 C 96 128, 118 124, 110 105 C 102 102, 94 104, 88 108 Z",
              vein: "M 91 109 Q 100 114, 107 118",
              fill: "#5B7722",
              origin: "88px 108px",
              delay: 0.44,
            },
            {
              d: "M 140 72 C 138 50, 158 46, 160 66 C 154 72, 146 74, 140 72 Z",
              vein: "M 142 70 Q 149 62, 154 57",
              fill: "#7E9E36",
              origin: "140px 72px",
              delay: 0.52,
            },
            {
              d: "M 114 126 C 104 142, 120 156, 130 136 C 126 130, 120 127, 114 126 Z",
              vein: "M 116 128 Q 120 136, 123 142",
              fill: "#7E9E36",
              origin: "114px 126px",
              delay: 0.56,
            },
          ].map((leaf, idx) => (
            <motion.g
              key={idx}
              style={{ transformOrigin: leaf.origin }}
              initial={{ scale: 0, opacity: 0 }}
              animate={inView ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
              transition={{ duration: 0.55, delay: leaf.delay + delayOffset, ease: GROW_EASE }}
            >
              <path d={leaf.d} fill={leaf.fill} />
              <path
                d={leaf.vein}
                stroke="#FAF8F2"
                strokeOpacity="0.6"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            </motion.g>
          ))}

          {/* Main primary blossom at branch tip (184, 58) */}
          <g transform="translate(184, 58)">
            <motion.g
              style={{ transformOrigin: "0px 0px" }}
              initial={{ scale: 0, rotate: -25, opacity: 0 }}
              animate={
                inView
                  ? { scale: 1, rotate: 0, opacity: 1 }
                  : { scale: 0, rotate: -25, opacity: 0 }
              }
              transition={{ duration: 0.65, delay: 0.55 + delayOffset, ease: GROW_EASE }}
            >
              {[0, 60, 120, 180, 240, 300].map((angle) => (
                <g key={angle} transform={`rotate(${angle})`}>
                  <path
                    d="M0 0 C -6 -5, -5.5 -15, 0 -19 C 5.5 -15, 6 -5, 0 0 Z"
                    fill={palette.petalOuter}
                    stroke="#172116"
                    strokeOpacity="0.14"
                    strokeWidth="0.6"
                  />
                  <path
                    d="M0 -2 C -2 -6, -2 -11, 0 -15 C 2 -11, 2 -6, 0 -2 Z"
                    fill={palette.petalInner}
                    fillOpacity="0.72"
                  />
                </g>
              ))}
              <circle r="4.6" fill={palette.center} />
              <circle r="2" fill="#B5721C" />
            </motion.g>
          </g>

          {/* Secondary medium blossom on upper branch (128, 38) */}
          <g transform="translate(128, 38)">
            <motion.g
              style={{ transformOrigin: "0px 0px" }}
              initial={{ scale: 0, rotate: -20, opacity: 0 }}
              animate={
                inView
                  ? { scale: 0.78, rotate: 0, opacity: 1 }
                  : { scale: 0, rotate: -20, opacity: 0 }
              }
              transition={{ duration: 0.6, delay: 0.65 + delayOffset, ease: GROW_EASE }}
            >
              {[0, 72, 144, 216, 288].map((angle) => (
                <path
                  key={angle}
                  d="M0 0 C -5 -5, -4.5 -13, 0 -16 C 4.5 -13, 5 -5, 0 0 Z"
                  fill={palette.bud}
                  stroke="#172116"
                  strokeOpacity="0.12"
                  strokeWidth="0.6"
                  transform={`rotate(${angle})`}
                />
              ))}
              <circle r="4.2" fill={palette.center} />
            </motion.g>
          </g>

          {/* Small lower flower bud at (152, 146) */}
          <g transform="translate(152, 146)">
            <motion.g
              style={{ transformOrigin: "0px 0px" }}
              initial={{ scale: 0, opacity: 0 }}
              animate={inView ? { scale: 0.65, opacity: 1 } : { scale: 0, opacity: 0 }}
              transition={{ duration: 0.55, delay: 0.72 + delayOffset, ease: GROW_EASE }}
            >
              {[0, 72, 144, 216, 288].map((angle) => (
                <path
                  key={angle}
                  d="M0 0 C -4.5 -4.5, -4 -12, 0 -14.5 C 4 -12, 4.5 -4.5, 0 0 Z"
                  fill={palette.petalOuter}
                  stroke="#172116"
                  strokeOpacity="0.12"
                  strokeWidth="0.5"
                  transform={`rotate(${angle})`}
                />
              ))}
              <circle r="3.8" fill={palette.center} />
            </motion.g>
          </g>
        </svg>
      </motion.div>
    </div>
  );
}
