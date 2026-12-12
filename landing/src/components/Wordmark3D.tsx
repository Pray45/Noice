import { useId } from "react";
import bushFoliageUrl from "../assets/bush-foliage.jpg";

type Wordmark3DProps = {
  as?: "h1" | "p";
  label?: string;
  className?: string;
};

const BUSH_EXTRUSION_SHADOW = [
  "0 1px 0 #314B10",
  "0 2px 0 #2D450E",
  "0 3px 0 #283E0C",
  "0 4px 0 #24380A",
  "0 5px 0 #1F3108",
  "0 6px 0 #1B2B07",
  "0 7px 0 #172505",
  "0 8px 0 #142004",
  "0 9px 0 #111B03",
  "0 10px 0 #0D1502",
  "0 20px 34px rgba(18, 28, 12, 0.32)",
].join(", ");

export function Wordmark3D({ as = "p", label = "noice", className = "" }: Wordmark3DProps) {
  const Tag = as;
  const uid = useId().replace(/:/g, "");
  const rimFilterId = `bush-rim-${uid}`;
  const faceFilterId = `bush-face-${uid}`;

  return (
    <Tag
      className={`relative inline-block select-none font-sans leading-[0.82] font-extrabold tracking-[-0.06em] ${className}`}
    >
      {/* Hidden SVG filters giving the letter contours organic leafy topiary edges */}
      <svg aria-hidden="true" className="pointer-events-none absolute h-0 w-0 overflow-hidden">
        <defs>
          <filter id={rimFilterId} x="-12%" y="-12%" width="124%" height="124%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.065"
              numOctaves="3"
              seed="4"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="7"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <filter id={faceFilterId} x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.08"
              numOctaves="2"
              seed="9"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="3.2"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Back 3D extruded dark-canopy hedge sides + ambient meadow shadow */}
      <span
        aria-hidden="true"
        style={{
          textShadow: BUSH_EXTRUSION_SHADOW,
          filter: `url(#${rimFilterId})`,
        }}
        className="pointer-events-none absolute inset-0 px-[0.04em] text-[#283F0C]"
      >
        {label}
      </span>

      {/* Front sunlit bush foliage canopy clipped into organic-edged `noice` letters */}
      <span
        style={{ filter: `url(#${faceFilterId})` }}
        className="relative z-10 inline-block"
      >
        <span
          style={{
            backgroundImage: `linear-gradient(180deg, rgba(255, 250, 214, 0.22) 0%, rgba(255, 255, 255, 0) 44%, rgba(12, 24, 5, 0.36) 100%), url(${bushFoliageUrl})`,
            backgroundSize: "100% 100%, 155px 155px",
            backgroundRepeat: "no-repeat, repeat",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
          className="inline-block px-[0.04em] text-transparent"
        >
          {label}
        </span>
      </span>
    </Tag>
  );
}
