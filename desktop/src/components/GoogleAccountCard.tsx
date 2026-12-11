import { CircleNotch, User } from "@phosphor-icons/react";
import { platform, type GoogleAccount } from "../lib/bridge";
import { deviceNoun } from "../lib/desktopPlatform";
import { useT } from "../lib/i18n";
import { usePhone } from "../lib/usePhone";
import { SettingsButton } from "./SettingsButton";
import { GuestAvatar } from "./GuestAvatar";
import { Icon } from "./Icon";
import { SettingRow } from "./SettingRow";

type GoogleAccountCardProps = {
  account: GoogleAccount;
  signingIn: boolean;
  onSignIn: () => void;
  onCancelSignIn: () => void;
};

const KEYRING_NOTE =
  "No keyring found, so Noice can't keep you signed in. Install GNOME Keyring or KWallet, then sign in again.";

const CARD = "rounded-[12px] [corner-shape:squircle] bg-wash p-5";

export function GoogleMark() {
  return (
    <img src="/brand/google.svg" alt="" width={22} height={22} />
  );
}

export function GoogleAccountCard({ account, signingIn, onSignIn, onCancelSignIn }: GoogleAccountCardProps) {
  const t = useT();
  const phone = usePhone();
  const keyringNote = account.keyringAvailable ? null : <p className="text-meta leading-snug text-ink-2">{KEYRING_NOTE}</p>;

  if (account.mode === "google") {
    const info = (
      <div className="flex items-center gap-3">
        {account.pictureUrl ? (
          <img loading="lazy" decoding="async"
            src={account.pictureUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="h-10 w-10 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-raised text-ink-2">
            <Icon icon={User} />
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-body font-semibold text-ink-1">{account.name ?? "Google account"}</p>
          {account.email && <p className="truncate text-meta text-ink-2">{account.email}</p>}
        </div>
      </div>
    );
    if (phone) {
      return (
        <div className="flex flex-col gap-3">
          {info}
          {keyringNote}
        </div>
      );
    }
    return (
      <div className={`flex flex-col gap-3 ${CARD}`}>
        {info}
        {keyringNote}
      </div>
    );
  }

  if (!phone) {
    return (
      <div className={CARD}>
        <div className="flex items-center gap-4">
          <GuestAvatar />
          <div className="min-w-0">
            <p className="text-body font-semibold text-ink-1">{t("settings.row.guest")}</p>
            <p className="mt-1 text-meta leading-snug text-ink-2">
              {`Your library stays on this ${deviceNoun(platform)}.`}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {keyringNote}
      <SettingRow
        icon={User}
        title={account.configured ? t("settings.row.googleSignIn") : t("settings.row.guest")}
        note={account.configured
          ? signingIn ? t("settings.note.waitGoogle") : t("settings.note.googleSync")
          : t("settings.note.guest")}
        control={account.configured ? (
          signingIn ? (
            <SettingsButton onClick={onCancelSignIn}>{t("dialog.cancel")}</SettingsButton>
          ) : (
            <SettingsButton onClick={onSignIn}>{t("settings.action.signIn")}</SettingsButton>
          )
        ) : undefined}
      />
    </>
  );
}

export function GoogleSignInRow({ account, signingIn, onSignIn, onCancelSignIn }: GoogleAccountCardProps) {
  const t = useT();
  const phone = usePhone();
  if (phone || account.mode === "google") return null;
  const status = account.reconnect
    ? "Sign in again to reconnect Google."
    : !account.configured
      ? "Google sign-in isn't available in this build."
      : signingIn
        ? t("settings.note.waitGoogle")
        : t("settings.note.googleSync");
  return (
    <div>
      <div className="flex items-center gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-raised">
          <GoogleMark />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-body font-medium text-ink-1">Google</p>
          <p className="text-meta leading-snug text-ink-2">{status}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {signingIn ? (
            <>
              <SettingsButton disabled className="gap-2">
                <span className="grid place-items-center bt-spin">
                  <Icon icon={CircleNotch} />
                </span>
                Waiting for Google…
              </SettingsButton>
              <SettingsButton variant="ghost" onClick={onCancelSignIn}>
                Cancel
              </SettingsButton>
            </>
          ) : (
            <SettingsButton variant="primary" disabled={!account.configured} onClick={onSignIn}>
              Sign in with Google
            </SettingsButton>
          )}
        </div>
      </div>
      {!account.keyringAvailable && <p className="mt-3 text-meta leading-snug text-ink-2">{KEYRING_NOTE}</p>}
    </div>
  );
}
