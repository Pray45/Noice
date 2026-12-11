import { SettingsButton } from "./SettingsButton";
import { useT } from "../lib/i18n";
import { SETTINGS_DESKTOP } from "../lib/settingsDesign";
import { usePhone } from "../lib/usePhone";

type SliderProps = {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  valueText?: string;
  defaultValue?: number;
};

export function Slider({ label, min, max, step, value, onChange, disabled = false, valueText, defaultValue }: SliderProps) {
  const t = useT();
  const phone = usePhone();
  const reset = defaultValue !== undefined && (
    <SettingsButton
      className={phone ? "!px-2" : ""}
      variant={phone ? "ghost" : "secondary"}
      aria-label={t("settings.slider.reset", { label })}
      disabled={disabled || value === defaultValue}
      onClick={() => onChange(defaultValue)}
    >
      {t("settings.action.reset")}
    </SettingsButton>
  );
  if (!phone) {
    return (
      <div className={SETTINGS_DESKTOP.sliderGroup}>
        <input
          type="range"
          aria-label={label}
          aria-valuetext={valueText}
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
          className={SETTINGS_DESKTOP.slider}
        />
        {reset}
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <input
        type="range"
        aria-label={label}
        aria-valuetext={valueText}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-10 [@media(pointer:coarse)]:h-11 w-28 min-w-0 flex-1 cursor-pointer accent-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default disabled:opacity-[var(--disabled-opacity)]"
      />
      {reset}
    </div>
  );
}
