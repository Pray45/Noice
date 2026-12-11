import { AppLogo } from "../../components/AppLogo";
import { Button } from "../../components/Button";
import { useT } from "../../lib/i18n";
import { APP_NAME } from "../../lib/app";
import { usePhone } from "../../lib/usePhone";

export const GITHUB_URL = "https://github.com/Pray45/Noice";
export const WEBSITE_URL = "https://github.com/Pray45/Noice";

export const LICENSE_URL = "https://github.com/Pray45/Noice/blob/main/LICENSE";

export function AboutHeader({ version, onLicense }: { version: string | null; onLicense: () => void }) {
  const t = useT();
  return (
    <div className="flex items-center gap-4">
      <AppLogo size={48} />
      <div className="min-w-0">
        <p className="font-title text-section font-semibold tracking-[-0.02em] text-ink-1">{APP_NAME}</p>
        {version && <p className="mt-1 text-meta tabular-nums text-ink-2">{t("settings.about.version", { version })}</p>}
        <a href={LICENSE_URL} onClick={(event) => { event.preventDefault(); onLicense(); }}
          className="mt-1 inline-block rounded text-meta text-ink-2 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
          {t("settings.about.license")}
        </a>
      </div>
    </div>
  );
}

export function AboutMaker({ onOpen, onWebsite }: { onOpen: () => void; onWebsite: () => void }) {
  const phone = usePhone();
  const t = useT();
  const note = (
    <p className="min-w-0 flex-1 text-body leading-[22px] text-ink-2">
      {t("settings.about.maker")}
    </p>
  );
  const buttons = (
    <div className="flex flex-wrap gap-2">
      <Button onClick={onOpen}>GitHub</Button>
      <Button onClick={onWebsite}>{t("settings.about.website")}</Button>
    </div>
  );
  if (phone) {
    return (
      <div className="flex flex-col items-start gap-3">
        {note}
        {buttons}
      </div>
    );
  }
  return <div className="flex items-center justify-between gap-4">{note}{buttons}</div>;
}
