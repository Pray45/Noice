import { useT } from "../lib/i18n";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import { DURATION_MS, EASE_IN_OUT, fade, gate, reducedMotion, useMotionReduced } from "../lib/motion";
import { CaretRight, X, MagnifyingGlass } from "@phosphor-icons/react";
import { Icon } from "../components/Icon";
import { PhoneIcon } from "../components/phone/PhoneIcon";
import { SectionHeader } from "../components/SectionHeader";
import { ViewTransition } from "../components/ViewTransition";
import { appVersion, platform } from "../lib/bridge";
import { usePhone } from "../lib/usePhone";
import { usesNativeAudio } from "../lib/nativeAudioDeck";
import type { NavDirection } from "../lib/navDirection";
import { SETTINGS_RADIUS, SETTINGS_SIZE, SETTINGS_SPACE, SETTINGS_TYPE } from "../lib/settingsDesign";
import { useDiscord } from "../stores/discord";
import { useUpdates } from "../stores/updates";
import { useNavigation, type View } from "../stores/navigation";
import { useSettings } from "../stores/settings";
import {
  buildCategories,
  CATEGORY_IDS,
  type CategoryId,
  type SettingsCategory,
} from "./settings/categories";
import { PhoneHeader } from "../components/phone/PhoneHeader";
import { GroupView, PageHeader } from "./settings/SettingsLayout";
import { HomeSectionsSettings } from "./settings/HomeSectionsSettings";
import { NetworkServersSettings } from "./settings/NetworkServersSettings";
import { AddonSourcesSettings } from "./settings/AddonSourcesSettings";
import { CrashLogs } from "./settings/CrashLogs";
import { filterCategories } from "./settings/search";

const STEP: Record<string, number> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

function resolveCategory(param: string | undefined): CategoryId {
  return CATEGORY_IDS.find((id) => id === param) ?? "playback";
}

function useAppVersion() {
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    appVersion().then(
      (value) => {
        if (live) setVersion(value);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  return version;
}

function SearchBox({ value, onChange, phone = false }: { value: string; onChange: (value: string) => void; phone?: boolean }) {
  const t = useT();
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onChange("");
  }

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-ink-2">
        <Icon icon={MagnifyingGlass} />
      </span>
      <input
        id="settings-filter"
        type="text"
        aria-label={t("settings.search.label")}
        placeholder={t("settings.search.label")}
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={onKeyDown}
        className={`${SETTINGS_SIZE.control} w-full ${SETTINGS_RADIUS.control} [corner-shape:squircle] pl-10 pr-10 text-base text-ink-1 placeholder:text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
          phone ? "bg-elevated" : "border border-separator bg-raised md:text-body"
        }`}
      />
      {value && (
        <button
          type="button"
          aria-label={t("settings.search.clear")}
          onClick={() => onChange("")}
          className={`hit-area absolute right-0 top-1/2 flex ${SETTINGS_SIZE.tap} -translate-y-1/2 items-center justify-center ${SETTINGS_RADIUS.control} [corner-shape:squircle] text-ink-2 motion-safe:transition-colors hover:text-ink-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus`}
        >
          <Icon icon={X} />
        </button>
      )}
    </div>
  );
}

type CategoryNavProps = {
  categories: SettingsCategory[];
  active: CategoryId;
  onSelect: (id: CategoryId) => void;
};

function CategoryNav({ categories, active, onSelect }: CategoryNavProps) {
  const t = useT();
  const buttons = useRef(new Map<CategoryId, HTMLButtonElement>());
  const [light, setLight] = useState({ top: 0, height: 0 });
  const reduced = reducedMotion();

  useLayoutEffect(() => {
    function measure() {
      const button = buttons.current.get(active);
      if (!button) return;
      const top = button.offsetTop;
      const height = button.offsetHeight;
      setLight((previous) =>
        previous.top === top && previous.height === height ? previous : { top, height },
      );
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [active, categories]);

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = STEP[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = categories[Math.min(categories.length - 1, Math.max(0, index + step))];
    onSelect(next.id);
    buttons.current.get(next.id)?.focus();
  }

  return (
    <nav aria-label={t("settings.search.categories")} className="relative flex flex-col gap-0.5">
      {light.height > 0 && (
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 rounded-[12px] [corner-shape:squircle] bg-raised shadow-[0_1px_2px_rgb(0_0_0/0.06)]"
          style={{ height: light.height }}
          initial={false}
          animate={{ y: light.top }}
          transition={gate(reduced, { duration: DURATION_MS.quick / 1000, ease: EASE_IN_OUT })}
        />
      )}
      {categories.map((category, index) => {
        const current = category.id === active;
        return (
          <button
            key={category.id}
            ref={(element) => {
              if (element) buttons.current.set(category.id, element);
              else buttons.current.delete(category.id);
            }}
            type="button"
            data-cat={category.id}
            aria-current={current ? "page" : undefined}
            onClick={() => onSelect(category.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`relative flex ${SETTINGS_SIZE.tap} w-full items-center gap-3 rounded-[12px] [corner-shape:squircle] px-3 py-2.5 text-left ${SETTINGS_TYPE.body} font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus motion-safe:transition-colors ${
              current ? "text-ink-1" : "text-ink-2 hover:bg-hover hover:text-ink-1"
            }`}
          >
            <Icon icon={category.icon} />
            {category.label}
          </button>
        );
      })}
    </nav>
  );
}

const PHONE_GROUPS: CategoryId[][] = [
  ["playback", "sound", "lyrics"],
  ["display", "library"],
  ["data", "about"],
];

const PHONE_ROW = `-mx-4 flex w-[calc(100%+2rem)] ${SETTINGS_SIZE.row} items-center gap-4 px-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus`;

function backOr(fallback: View) {
  const nav = useNavigation.getState();
  if (nav.navPast.length > 0) nav.goBack();
  else nav.navigate(fallback);
}

type PhoneSettingsProps = {
  categories: SettingsCategory[];
  results: SettingsCategory[];
  query: string;
  onQueryChange: (value: string) => void;
  open: SettingsCategory | undefined;
  onOpen: (id: CategoryId) => void;
  onBack: () => void;
};

function PhoneSettings({
  categories,
  results,
  query,
  onQueryChange,
  open,
  onOpen,
  onBack,
}: PhoneSettingsProps) {
  const t = useT();
  const searching = query.trim() !== "";
  const [pane, setPane] = useState<{ id: CategoryId | undefined; direction: NavDirection }>({
    id: open?.id,
    direction: "none",
  });
  if (pane.id !== open?.id) {
    setPane({ id: open?.id, direction: open ? "push" : "pop" });
  }

  const groups = PHONE_GROUPS.map((ids) =>
    ids.flatMap((id) => categories.filter((category) => category.id === id)),
  ).filter((items) => items.length > 0);

  let content: ReactNode;
  if (!searching && open) {
    content = (
      <div className="pb-6">
        <PhoneHeader title={open.label} onBack={onBack} backLabel={t("settings.profile.back")} />
        <div className={SETTINGS_SPACE.groups}>
          {open.groups.map((group, index) => (
            <GroupView key={group.title ?? index} group={group} />
          ))}
        </div>
      </div>
    );
  } else {
    content = (
      <div className="pb-6">
        <PhoneHeader title={t("settings.profile.title")} onBack={() => backOr({ name: "home" })} />
        <div className="mb-6">
          <SearchBox value={query} onChange={onQueryChange} phone />
        </div>
        {searching && results.length === 0 && (
          <p className={`pt-4 ${SETTINGS_TYPE.body} text-ink-2`}>{t("settings.search.empty", { query: query.trim() })}</p>
        )}
        {searching && results.map((category) => (
          <section key={category.id} className="mt-8 first:mt-0">
            <SectionHeader title={category.label} />
            <div className={SETTINGS_SPACE.groups}>
              {category.groups.map((group, index) => (
                <GroupView key={group.title ?? index} group={group} />
              ))}
            </div>
          </section>
        ))}
        {!searching && <div className="mt-2 space-y-8">
          {groups.map((items) => (
            <ul key={items[0].id} className="flex flex-col">
              {items.map((category) => (
                <li key={category.id}>
                  <button
                    type="button"
                    data-cat={category.id}
                    onClick={() => onOpen(category.id)}
                    className={`${PHONE_ROW} motion-safe:transition-transform motion-safe:duration-press motion-safe:active:scale-[0.97]`}
                  >
                    <span className="grid w-8 shrink-0 place-items-center text-ink-1">
                      <PhoneIcon icon={category.icon} />
                    </span>
                    <span className={`min-w-0 flex-1 truncate ${SETTINGS_TYPE.body} text-ink-1`}>{category.label}</span>
                    <span aria-hidden="true" className="shrink-0 text-ink-2">
                      <Icon icon={CaretRight} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>}
      </div>
    );
  }

  return (
    <ViewTransition routeKey={searching ? "search" : (open?.id ?? "root")} direction={pane.direction}>
      {content}
    </ViewTransition>
  );
}

function backToSettingsList(): void {
  const nav = useNavigation.getState();
  const previous = nav.navPast.at(-1);
  if (previous?.view.name === "settings" && previous.view.param === undefined) nav.goBack();
  else nav.replaceView({ name: "settings" });
}

export function SettingsView() {
  const t = useT();
  const desktopScroll = useRef<HTMLDivElement>(null);
  const view = useNavigation((state) => state.view);
  const replaceView = useNavigation((state) => state.replaceView);
  const navigate = useNavigation((state) => state.navigate);
  const settings = useSettings();
  const motionReduced = useMotionReduced();
  const version = useAppVersion();
  const updateState = useUpdates((store) => store.state);
  const discordStatus = useDiscord((state) => state.status);
  const [query, setQuery] = useState("");

  const active = resolveCategory(view.param);
  const loadDiscord = useDiscord((state) => state.load);

  useEffect(() => {
    void loadDiscord();
  }, [loadDiscord]);

  const categories = buildCategories({
    settings,
    version,
    platform,
    nativeAudio: usesNativeAudio,
    motionReduced,
    navigate,
    updates: {
      state: updateState,
      check: () => void useUpdates.getState().check(),
      install: () => void useUpdates.getState().install(),
      restart: () => void useUpdates.getState().restart(),
      openPage: (url: string) => useUpdates.getState().openPage(url),
    },
    discord: {
      status: discordStatus,
      setEnabled: (enabled) => void useDiscord.getState().setEnabled(enabled),
    },
  });
  const searching = query.trim() !== "";
  const results = filterCategories(categories, query);
  const current = categories.find((category) => category.id === active);
  const phone = usePhone();

  useLayoutEffect(() => {
    if (desktopScroll.current) desktopScroll.current.scrollTop = 0;
  }, [active, searching]);

  if (view.param === "home-sections") {
    return <HomeSectionsSettings />;
  }

  if (view.param === "crash-logs") {
    return <CrashLogs />;
  }

  if (view.param === "network-servers") {
    return <NetworkServersSettings />;
  }

  if (view.param === "add-on-sources") {
    return <AddonSourcesSettings />;
  }

  function select(id: CategoryId) {
    replaceView({ name: "settings", param: id });
  }

  const reduced = reducedMotion();

  if (phone) {
    return (
      <PhoneSettings
        categories={categories}
        results={results}
        query={query}
        onQueryChange={setQuery}
        open={categories.find((category) => category.id === view.param)}
        onOpen={(id) => navigate({ name: "settings", param: id })}
        onBack={backToSettingsList}
      />
    );
  }

  return (
    <div className="desktop-settings-layout grid h-full min-h-0 grid-cols-[clamp(9rem,24%,13.75rem)_minmax(0,1fr)] gap-[clamp(1rem,4%,2rem)]">
      <aside className="sticky top-0 flex min-h-0 flex-col gap-3 rounded-[12px] [corner-shape:squircle] bg-wash p-3">
        <SearchBox value={query} onChange={setQuery} />
        <CategoryNav categories={categories} active={active} onSelect={select} />
      </aside>

      <div ref={desktopScroll} className="overlay-scroll min-h-0 min-w-0 overflow-x-hidden overflow-y-auto pr-2">
        <div className="settings-content max-w-[680px] pb-5 pl-1">
          {searching ? (
            results.length > 0 ? (
              <div className={SETTINGS_SPACE.desktopGroups}>
                {results.map((category) => (
                  <section key={category.id}>
                    <SectionHeader title={category.label} />
                    <div className={SETTINGS_SPACE.desktopGroups}>
                      {category.groups.map((group, index) => (
                        <GroupView key={group.title ?? index} group={group} />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            ) : (
              <p className={`pt-2 ${SETTINGS_TYPE.body} text-ink-2`}>{t("settings.search.empty", { query: query.trim() })}</p>
            )
          ) : (
            current && (
              <motion.div
                key={current.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={gate(reduced, fade)}
              >
                <PageHeader title={current.label} />
                <div className={SETTINGS_SPACE.desktopGroups}>
                  {current.groups.map((group, index) => (
                    <GroupView key={group.title ?? index} group={group} />
                  ))}
                </div>
              </motion.div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
