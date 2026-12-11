import { persistCorruptList } from "./bridge";
import { t } from "./i18n";
import { useUI } from "../stores/ui";

export type CorruptCopy = { name: string; at_ms: number };

export const CORRUPT_NOTICE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function shouldShowCorruptNotice(copies: readonly CorruptCopy[], now: number): boolean {
  return copies.some((copy) => now - copy.at_ms <= CORRUPT_NOTICE_WINDOW_MS);
}

let started = false;

export function startCorruptStoreNotice(): void {
  if (started) return;
  started = true;
  void persistCorruptList()
    .then((copies) => {
      if (shouldShowCorruptNotice(copies, Date.now())) useUI.getState().toast(t("notice.corruptStore"), "info");
    })
    .catch((error: unknown) => console.warn(`[noice] corrupt store check failed: ${String(error)}`));
}
