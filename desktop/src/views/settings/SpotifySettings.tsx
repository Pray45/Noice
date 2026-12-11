import { useEffect, useId, useState } from "react";
import { CaretDown, CaretUp, Copy, Eye, EyeSlash, Info, LockSimple } from "@phosphor-icons/react";
import { Button } from "../../components/Button";
import { Icon } from "../../components/Icon";
import { openExternal, spotifySetClientId, spotifySignIn, spotifySignOut, spotifyStatus, type SpotifyAccount } from "../../lib/bridge";
import { useT } from "../../lib/i18n";
import { spotifyStatusText } from "../../lib/spotifyLibrary";
import { usePhone } from "../../lib/usePhone";

const STEP_BADGE = "grid size-6 shrink-0 place-items-center rounded-full bg-raised text-meta font-medium text-ink-2";
const FIELD = "border border-separator bg-raised text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

function SpotifyMark() {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-raised text-ink-1" aria-hidden="true">
      <img src="/brand/spotify.svg" alt="" width={22} height={22} className="dark:invert" />
    </span>
  );
}

export function SpotifySettings() {
  const t = useT();
  const phone = usePhone();
  const redirectLabel = useId();
  const clientIdId = useId();
  const panelId = useId();
  const [account, setAccount] = useState<SpotifyAccount | null>(null);
  const [clientId, setClientId] = useState("");
  const [busy, setBusy] = useState<"signIn" | "save" | "disconnect" | null>(null);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    let live = true;
    spotifyStatus().then((next) => {
      if (live) {
        setAccount(next);
        setClientId(next.ownClientId ?? "");
      }
    }).catch(() => {
      if (live) setMessage(t("settings.spotify.loadError"));
    });
    return () => { live = false; };
  }, []);

  async function update(action: "signIn" | "disconnect" | "save") {
    setBusy(action);
    setMessage("");
    try {
      const next = action === "save" ? await spotifySetClientId(clientId.trim())
        : action === "disconnect" ? await spotifySignOut() : await spotifySignIn();
      setAccount(next);
      setClientId(next.ownClientId ?? "");
      if (action === "save") setMessage(t("settings.spotify.saved"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(null);
    }
  }

  async function copyRedirect() {
    if (!account) return;
    try {
      await navigator.clipboard.writeText(account.redirectUri);
      setCopied(true);
    } catch {
      setMessage(t("settings.spotify.copyError"));
    }
  }

  const value = clientId.trim();
  const invalid = value.length > 0 && !/^[a-f0-9]{32}$/i.test(value);
  const changed = value !== (account?.ownClientId ?? "");
  const statusText = account && !account.configured ? t("settings.spotify.unavailable") : spotifyStatusText(account, busy === "signIn") || (!message ? t("settings.spotify.loading") : "");
  const hint = t(invalid ? "settings.spotify.invalidId" : account?.ownClientId ? "settings.spotify.clearId" : account?.configured ? "settings.spotify.overrideId" : "settings.spotify.requiredId");

  if (phone) {
    return (
      <section aria-label={t("settings.spotify.name")} className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-body font-medium">{t("settings.spotify.name")}</h3>
            <p role="status" className="text-meta text-ink-2">{statusText}</p>
            {account?.configured && (
              <p className="text-meta text-ink-2">{t(account.ownClientId ? "settings.spotify.ownActive" : "settings.spotify.builtInActive")}</p>
            )}
          </div>
          {account?.signedIn && (
            <div className="shrink-0">
              <Button disabled={!!busy} onClick={() => void update("disconnect")}>{t("settings.action.disconnect")}</Button>
            </div>
          )}
          {account && !account.signedIn && account.configured && (
            <div className="shrink-0">
              <Button disabled={!!busy} onClick={() => void update("signIn")}>{t("settings.spotify.connect")}</Button>
            </div>
          )}
        </div>
        {account && (
          <details className="group">
            <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 rounded-lg text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus [&::-webkit-details-marker]:hidden">
              <span className="min-w-0 flex-1">{t("settings.spotify.ownSetup")}</span>
              <span className="shrink-0 group-open:rotate-180">
                <Icon icon={CaretDown} />
              </span>
            </summary>
            <ol className="mb-4 list-decimal space-y-2 pl-5 text-meta text-ink-2">
              <li>
                {t("settings.spotify.stepCreate")}{" "}
                <a href="https://developer.spotify.com/dashboard" className="text-ink-1 underline"
                  onClick={(event) => {
                    event.preventDefault();
                    void openExternal(event.currentTarget.href).catch(() => setMessage(t("settings.spotify.dashboardError")));
                  }}>
                  {t("settings.spotify.dashboard")}
                </a>
              </li>
              <li>{t("settings.spotify.stepRedirect")}</li>
              <li>{t("settings.spotify.stepUsers")}</li>
              <li>{t("settings.spotify.stepClient")}</li>
            </ol>
            <div className="mb-4">
              <label id={redirectLabel} className="block text-meta">{t("settings.spotify.redirect")}</label>
              <div className="mt-1 flex items-center gap-2">
                <input readOnly aria-labelledby={redirectLabel} value={account.redirectUri}
                  onFocus={(event) => event.currentTarget.select()}
                  className="h-10 min-w-0 flex-1 select-all rounded-lg border border-separator bg-surface px-3 font-mono text-meta focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus" />
                <Button onClick={() => void copyRedirect()}>{t(copied ? "settings.action.copied" : "settings.action.copy")}</Button>
              </div>
            </div>
            <label className="block text-meta">{t("settings.spotify.clientId")}
              <input value={clientId} onChange={(event) => setClientId(event.target.value)} disabled={!!busy}
                spellCheck={false} autoCapitalize="none" autoComplete="off" aria-invalid={invalid}
                className="my-1 block min-h-10 w-full select-text rounded-lg border border-separator bg-surface px-3 text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus" />
            </label>
            <p className="mb-2 text-meta text-ink-2">{hint}</p>
            {(!changed || account.signedIn) && (
              <p className="mb-2 text-meta text-ink-2">
                {t(changed ? "settings.spotify.signOutOnChange" : "settings.spotify.noChanges")}
              </p>
            )}
            <Button disabled={!!busy || invalid || !changed} onClick={() => void update("save")}>{t("dialog.save")}</Button>
          </details>
        )}
        {message && <p role="status" className="text-meta">{message}</p>}
      </section>
    );
  }

  return (
    <section aria-label={t("settings.spotify.name")} className="space-y-4">
      <div className="flex items-center gap-4">
        <SpotifyMark />
        <div className="min-w-0 flex-1">
          <h3 className="text-body font-medium text-ink-1">{t("settings.spotify.name")}</h3>
          <p role="status" className="text-meta text-ink-2">{statusText}</p>
          {account?.configured && (
            <p className="text-meta text-ink-2">{t(account.ownClientId ? "settings.spotify.ownActive" : "settings.spotify.builtInActive")}</p>
          )}
        </div>
        {account?.signedIn && (
          <div className="shrink-0">
            <Button disabled={!!busy} onClick={() => void update("disconnect")}>{t("settings.action.disconnect")}</Button>
          </div>
        )}
        {account && !account.signedIn && account.configured && (
          <div className="shrink-0">
            <Button disabled={!!busy} onClick={() => void update("signIn")}>{t("settings.spotify.connect")}</Button>
          </div>
        )}
        {account && (
          <button type="button" aria-expanded={open} aria-controls={panelId} aria-label={t("settings.spotify.ownSetup")}
            onClick={() => setOpen((current) => !current)}
            className="grid size-10 shrink-0 place-items-center rounded-full text-ink-1 motion-safe:transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            <Icon icon={open ? CaretUp : CaretDown} />
          </button>
        )}
      </div>
      {account && open && (
        <div id={panelId} className="rounded-[12px] [corner-shape:squircle] bg-wash p-5">
          <h4 className="text-body font-semibold text-ink-1">{t("settings.spotify.ownSetup")}</h4>
          <ol className="mt-4 flex flex-col gap-3">
            <li className="flex items-start gap-3 text-body text-ink-1">
              <span className={STEP_BADGE}>1</span>
              <span className="min-w-0 pt-0.5">
                {t("settings.spotify.stepCreate")}{" "}
                <a href="https://developer.spotify.com/dashboard" className="underline"
                  onClick={(event) => {
                    event.preventDefault();
                    void openExternal(event.currentTarget.href).catch(() => setMessage(t("settings.spotify.dashboardError")));
                  }}>
                  {t("settings.spotify.dashboard")}
                </a>
              </span>
            </li>
            <li className="flex items-start gap-3 text-body text-ink-1">
              <span className={STEP_BADGE}>2</span>
              <span className="min-w-0 pt-0.5">{t("settings.spotify.stepRedirect")}</span>
            </li>
            <li className="flex items-start gap-3 text-body text-ink-1">
              <span className={STEP_BADGE}>3</span>
              <span className="min-w-0 pt-0.5">{t("settings.spotify.stepUsers")}</span>
            </li>
            <li className="flex items-start gap-3 text-body text-ink-1">
              <span className={STEP_BADGE}>4</span>
              <span className="min-w-0 pt-0.5">{t("settings.spotify.stepClient")}</span>
            </li>
          </ol>
          <div className="mt-6 grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-5">
            <label id={redirectLabel} className="flex items-center gap-2 text-body text-ink-1">
              {t("settings.spotify.redirect")}
              <Icon icon={Info} />
            </label>
            <div className="flex min-w-0 items-center gap-3">
              <input readOnly aria-labelledby={redirectLabel} value={account.redirectUri}
                onFocus={(event) => event.currentTarget.select()}
                className={`h-11 min-w-0 flex-1 select-all rounded-[12px] [corner-shape:squircle] px-4 font-mono text-meta ${FIELD}`} />
              <button type="button" onClick={() => void copyRedirect()}
                className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-body hover:bg-hover motion-safe:transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${FIELD}`}>
                <Icon icon={Copy} />
                {t(copied ? "settings.action.copied" : "settings.action.copy")}
              </button>
            </div>
            <label htmlFor={clientIdId} className="flex items-center gap-2 text-body text-ink-1">
              {t("settings.spotify.clientId")}
              <Icon icon={LockSimple} />
            </label>
            <div className="relative min-w-0">
              <input id={clientIdId} type={revealed ? "text" : "password"} value={clientId}
                onChange={(event) => setClientId(event.target.value)} disabled={!!busy}
                spellCheck={false} autoCapitalize="none" autoComplete="off" aria-invalid={invalid}
                className={`h-11 w-full min-w-0 select-text rounded-[12px] [corner-shape:squircle] py-0 pl-4 pr-12 text-body ${FIELD}`} />
              <button type="button" aria-label={t(revealed ? "settings.spotify.hideId" : "settings.spotify.showId")} aria-pressed={revealed}
                onClick={() => setRevealed((current) => !current)}
                className="absolute inset-y-0 right-2 my-auto grid size-8 place-items-center rounded-full text-ink-2 motion-safe:transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                <Icon icon={revealed ? Eye : EyeSlash} />
              </button>
            </div>
            <p className="col-start-2 -mt-3 text-meta text-ink-2">{hint}</p>
            {(!changed || account.signedIn) && (
              <p className="col-start-2 -mt-3 text-meta text-ink-2">
                {t(changed ? "settings.spotify.signOutOnChange" : "settings.spotify.noChanges")}
              </p>
            )}
          </div>
          <button type="button" disabled={!!busy || invalid || !changed} onClick={() => void update("save")}
            className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-ink-1 px-8 text-body font-medium text-base motion-safe:transition-[opacity,transform] motion-safe:duration-quick motion-safe:enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            {t("dialog.save")}
          </button>
        </div>
      )}
      {message && <p role="status" className="text-meta">{message}</p>}
    </section>
  );
}
