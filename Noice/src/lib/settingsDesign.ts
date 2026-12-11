export const SETTINGS_TYPE = {
  heading: "text-[1.125rem] font-semibold leading-6 text-ink-1",
  groupHeading: "text-[0.875rem] font-semibold leading-5 text-ink-2",
  body: "text-[0.9375rem] leading-5",
  note: "text-[0.8125rem] leading-[1.125rem] text-ink-2",
  value: "w-24 shrink-0 text-right text-[0.8125rem] leading-[1.125rem] tabular-nums text-ink-2",
  valueStacked: "w-24 shrink-0 text-left text-[0.8125rem] leading-[1.125rem] tabular-nums text-ink-2",
  segment: "min-h-10 min-w-10 [@media(pointer:coarse)]:min-h-11 shrink-0 whitespace-nowrap px-3 text-[0.8125rem] font-medium",
} as const;

export const SETTINGS_DESKTOP = {
  title: "text-[0.875rem] leading-5 font-medium text-ink-1",
  description: "mt-0.5 max-w-[46ch] text-pretty text-[0.8125rem] leading-[1.125rem] text-ink-2",
  row: "flex items-start gap-6 py-3",
  rowStacked: "flex flex-col items-stretch gap-2 py-3",
  text: "min-w-0 flex-1",
  controls: "flex items-center gap-3",
  controlsLine: "h-5 shrink-0 justify-end",
  controlsStacked: "w-full justify-start",
  value: "w-24 shrink-0 text-right text-[0.8125rem] leading-5 tabular-nums text-ink-2",
  readout: "w-12 shrink-0 text-right text-[0.8125rem] leading-5 tabular-nums text-ink-2",
  box: "flex flex-col rounded-[12px] [corner-shape:squircle] bg-wash px-4 py-1",
  button: "inline-flex h-9 shrink-0 items-center justify-center rounded-[10px] border border-ink-1/10 bg-raised px-4 text-[0.8125rem] font-medium text-ink-1 motion-safe:transition-colors motion-safe:duration-quick motion-safe:ease-out hover:bg-ink-1/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)]",
  buttonDanger: "text-danger-text",
  buttonPrimary: "border-transparent bg-accent text-on-accent hover:opacity-90",
  segmentTrack: "inline-flex h-9 max-w-full shrink-0 flex-wrap items-center gap-0.5 rounded-[10px] bg-ink-1/[0.06] p-1",
  segment: "inline-flex h-7 shrink-0 items-center justify-center whitespace-nowrap rounded-[6px] px-3 text-[0.8125rem] font-medium motion-safe:transition-colors motion-safe:duration-quick motion-safe:ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
  segmentSelected: "bg-raised text-ink-1 shadow-[0_1px_2px_rgb(0_0_0/0.08)]",
  segmentIdle: "text-ink-2 hover:text-ink-1",
  slider: "h-10 w-40 min-w-0 shrink-0 cursor-pointer accent-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-default disabled:opacity-[var(--disabled-opacity)]",
  sliderGroup: "flex shrink-0 items-center gap-2",
} as const;

export const SETTINGS_SIZE = {
  tap: "min-h-11 min-w-11",
  control: "min-h-10 [@media(pointer:coarse)]:min-h-11",
  row: "min-h-14",
} as const;

export const SETTINGS_SPACE = {
  rows: "gap-1",
  groups: "space-y-6",
  desktopGroups: "space-y-8",
  heading: "mb-2",
  controls: "gap-3",
  row: "gap-4",
} as const;

export const SETTINGS_RADIUS = {
  control: "rounded-[12px]",
  segment: "rounded-[10px]",
} as const;
