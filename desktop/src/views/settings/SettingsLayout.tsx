import { useT } from "../../lib/i18n";
import { CaretLeft } from "@phosphor-icons/react";
import { Icon } from "../../components/Icon";
import { SettingRow } from "../../components/SettingRow";
import { PhoneHeader } from "../../components/phone/PhoneHeader";
import { SETTINGS_DESKTOP, SETTINGS_SPACE, SETTINGS_TYPE } from "../../lib/settingsDesign";
import { usePhone } from "../../lib/usePhone";
import type { SettingsGroup } from "./categories";

export function GroupView({ group }: { group: SettingsGroup }) {
  const phone = usePhone();
  const rows = group.rows.map((row) => <SettingRow key={row.id} {...row} compact={group.compact} />);
  if (phone) {
    return (
      <section>
        {group.title && <h2 className={`${SETTINGS_SPACE.heading} ${SETTINGS_TYPE.heading}`}>{group.title}</h2>}
        {group.note && <p className={`${SETTINGS_SPACE.heading} ${SETTINGS_TYPE.note}`}>{group.note}</p>}
        {group.rows.length > 0 ? (
          <>
            <div className={`flex flex-col ${SETTINGS_SPACE.rows}`}>
              {rows}
            </div>
            {group.body && <div className="mt-4">{group.body}</div>}
          </>
        ) : (
          group.body
        )}
      </section>
    );
  }
  return (
    <section>
      {group.title && <h2 className={`${SETTINGS_SPACE.heading} px-1 ${SETTINGS_TYPE.groupHeading}`}>{group.title}</h2>}
      {group.note && <p className={`${SETTINGS_SPACE.heading} px-1 ${SETTINGS_TYPE.note}`}>{group.note}</p>}
      {group.rows.length > 0 ? (
        <div data-group-box="" className={SETTINGS_DESKTOP.box}>
          {rows}
          {group.body}
        </div>
      ) : (
        group.body
      )}
    </section>
  );
}

type PageHeaderProps = {
  title: string;
  note?: string;
  onBack?: () => void;
  backLabel?: string;
};

export function PageHeader({ title, note, onBack, backLabel }: PageHeaderProps) {
  const phone = usePhone();
  const t = useT();
  const back = backLabel ?? t("settings.profile.back");
  if (phone) {
    return (
      <>
        <PhoneHeader title={title} onBack={onBack} backLabel={back} />
        {note && <p className={`mb-4 ${SETTINGS_TYPE.note}`}>{note}</p>}
      </>
    );
  }
  return (
    <header className="mb-6 flex items-start gap-2">
      {onBack && (
        <button
          type="button"
          aria-label={back}
          onClick={onBack}
          className={`-ml-2 -mt-1 flex size-10 shrink-0 items-center justify-center rounded-[12px] [corner-shape:squircle] text-ink-1 motion-safe:transition-colors hover:bg-wash focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus`}
        >
          <Icon icon={CaretLeft} />
        </button>
      )}
      <div className="min-w-0">
        <h1 className="text-section font-semibold text-ink-1">{title}</h1>
        {note && <p className={`mt-1 ${SETTINGS_TYPE.note}`}>{note}</p>}
      </div>
    </header>
  );
}
