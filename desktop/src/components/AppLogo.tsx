import { useState } from "react";
import logoUrl from "../assets/noice-logo.svg";

type AppLogoProps = { size?: number; launch?: boolean; label?: string; introTarget?: boolean };

export function AppLogo({ size = 40, launch = false, label, introTarget = false }: AppLogoProps) {
  const [tapped, setTapped] = useState(false);
  return (
    <span
      className="app-logo"
      data-motion={launch ? "launch" : tapped ? "tap" : "interactive"}
      data-intro-target={introTarget || undefined}
      onPointerDown={() => setTapped(true)}
      onAnimationEnd={(event) => {
        if (event.animationName === "logo-blink") setTapped(false);
      }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ width: size, height: size }}
    >
      <img src={logoUrl} alt={label ?? ""} draggable={false} className="h-full w-full rounded-full object-cover" />
    </span>
  );
}
