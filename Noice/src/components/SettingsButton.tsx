import type { ComponentProps } from "react";
import { Button } from "./Button";
import { SETTINGS_DESKTOP } from "../lib/settingsDesign";
import { usePhone } from "../lib/usePhone";

type SettingsButtonProps = ComponentProps<typeof Button>;

export function SettingsButton({ variant = "secondary", className = "", ...props }: SettingsButtonProps) {
  const phone = usePhone();
  if (phone) return <Button variant={variant} className={className} {...props} />;
  const tone =
    variant === "primary" ? SETTINGS_DESKTOP.buttonPrimary : variant === "danger" ? SETTINGS_DESKTOP.buttonDanger : "";
  return <button type="button" className={`${SETTINGS_DESKTOP.button} ${tone} ${className}`} {...props} />;
}
