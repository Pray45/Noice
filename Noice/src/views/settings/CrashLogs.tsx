import { useEffect, useState } from "react";
import { Copy, Trash } from "@phosphor-icons/react";
import { Button } from "../../components/Button";
import { useT } from "../../lib/i18n";
import { Icon } from "../../components/Icon";
import { useCrashes, type CrashLog } from "../../stores/crashes";
import { useNavigation } from "../../stores/navigation";
import { PageHeader } from "./SettingsLayout";

function formatCrashTime(at: number): string {
  return new Date(at * 1000).toLocaleString();
}

export function crashText(log: CrashLog): string {
  return `${formatCrashTime(log.at)}\n${log.message}`;
}

export function CrashLogs() {
  const t = useT();
  const logs = useCrashes((state) => state.logs);
  const loaded = useCrashes((state) => state.loaded);
  const fetchCrashes = useCrashes((state) => state.fetchCrashes);
  const clearCrashes = useCrashes((state) => state.clearCrashes);
  const navigate = useNavigation((state) => state.navigate);
  const [copied, setCopied] = useState<number | null>(null);

  useEffect(() => {
    void fetchCrashes();
  }, [fetchCrashes]);

  useEffect(() => {
    if (copied === null) return;
    const timer = setTimeout(() => setCopied(null), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(index: number, log: CrashLog) {
    try {
      await navigator.clipboard.writeText(crashText(log));
      setCopied(index);
    } catch (error) {
      console.error("Could not copy the crash log", error);
    }
  }

  return (
    <div className="max-w-[680px] pb-8">
      <PageHeader
        title={t("settings.row.crashLogs")}
        note={t("settings.crashes.intro")}
        onBack={() => navigate({ name: "settings", param: "about" })}
      />

      <p role="status" aria-live="polite" className="sr-only">
        {copied !== null ? t("settings.crashes.copied") : ""}
      </p>

      {!loaded ? (
        <p className="py-3 text-body text-ink-2">{t("settings.crashes.loading")}</p>
      ) : logs.length === 0 ? (
        <p className="py-3 text-body text-ink-2">{t("settings.crashes.empty")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {logs.map((log, index) => (
            <li key={`${log.at}-${index}`} className="py-3">
              <div className="flex min-h-10 items-center justify-between gap-3">
                <span className="text-meta tabular-nums text-ink-2">{formatCrashTime(log.at)}</span>
                <Button
                  className="gap-2"
                  onClick={() => void copy(index, log)}
                  aria-label={t("settings.crashes.copyAt", { time: formatCrashTime(log.at) })}
                >
                  <Icon icon={Copy} />
                  {t(copied === index ? "settings.action.copied" : "settings.action.copy")}
                </Button>
              </div>
              <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-meta text-ink-1">{log.message}</pre>
            </li>
          ))}
        </ul>
      )}

      {logs.length > 0 && (
        <div className="mt-6">
          <Button className="gap-2" onClick={() => void clearCrashes()}>
            <Icon icon={Trash} />
            {t("settings.crashes.clear")}
          </Button>
        </div>
      )}
    </div>
  );
}
