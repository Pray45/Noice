import { usePhone } from "../lib/usePhone";

const TITLE_WIDTHS = ["42%", "58%", "34%", "49%", "54%", "38%", "46%", "40%", "52%"];
const ARTIST_WIDTHS = ["24%", "31%", "20%", "27%", "22%", "29%", "25%", "21%", "28%"];

export function TrackRowsSkeleton({
  rows,
  numbered = false,
  artwork = true,
  phone = false,
}: {
  rows: number;
  numbered?: boolean;
  artwork?: boolean;
  phone?: boolean;
}) {
  return (
    <div aria-hidden="true" className={phone ? "space-y-1" : "space-y-0.5"}>
      {Array.from({ length: rows }, (_, index) => {
        const titleW = TITLE_WIDTHS[index % TITLE_WIDTHS.length];
        const artistW = ARTIST_WIDTHS[index % ARTIST_WIDTHS.length];
        return (
          <div key={index} className={`flex items-center gap-3 px-2 ${phone ? "h-14" : "h-[52px]"}`}>
            {numbered && <span className="h-3 w-5 shrink-0 rounded bg-wash bt-skeleton" />}
            {artwork && (
              <span className={`shrink-0 bg-wash bt-skeleton ${phone ? "h-12 w-12 rounded-[6px]" : "h-10 w-10 rounded-md"}`} />
            )}
            <span className="min-w-0 flex-1 space-y-2">
              <span className="block h-3.5 rounded bg-wash bt-skeleton" style={{ width: titleW }} />
              <span className="block h-2.5 rounded bg-wash bt-skeleton" style={{ width: artistW }} />
            </span>
            {!phone && <span className="h-3 w-9 shrink-0 rounded bg-wash bt-skeleton" />}
          </div>
        );
      })}
    </div>
  );
}

export function CoverCardsSkeleton({
  count = 8,
  gridClass,
  round = false,
}: {
  count?: number;
  gridClass: string;
  round?: boolean;
}) {
  return (
    <div aria-hidden="true" className={gridClass}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="min-w-0">
          <div className={`aspect-square w-full bg-wash bt-skeleton ${round ? "rounded-full" : "rounded-[10px]"}`} />
          <div className="mt-2.5 h-3.5 w-3/4 rounded bg-wash bt-skeleton" />
          <div className="mt-1.5 h-3 w-1/2 rounded bg-wash bt-skeleton" />
        </div>
      ))}
    </div>
  );
}

export function BrowseSkeleton({ rows }: { rows: number }) {
  const phone = usePhone();
  return (
    <div role="status" aria-label="Loading" className="space-y-7">
      {phone ? (
        <div aria-hidden="true" className="flex flex-col items-center gap-4 pt-2 text-center">
          <div className="h-[200px] w-[200px] rounded-[12px] bg-wash bt-skeleton" />
          <div className="h-6 w-48 rounded-md bg-wash bt-skeleton" />
          <div className="h-3.5 w-32 rounded bg-wash bt-skeleton" />
          <div className="flex items-center gap-3 pt-1">
            <div className="h-12 w-12 rounded-full bg-wash bt-skeleton" />
            <div className="h-10 w-10 rounded-full bg-wash bt-skeleton" />
            <div className="h-10 w-10 rounded-full bg-wash bt-skeleton" />
          </div>
        </div>
      ) : (
        <div aria-hidden="true" className="flex items-end gap-6">
          <div className="h-[232px] w-[232px] shrink-0 rounded-art bg-wash bt-skeleton" />
          <div className="min-w-0 flex-1 space-y-3 pb-1">
            <div className="h-3.5 w-16 rounded bg-wash bt-skeleton" />
            <div className="h-11 w-72 max-w-full rounded-[8px] bg-wash bt-skeleton" />
            <div className="h-4 w-48 max-w-full rounded bg-wash bt-skeleton" />
            <div className="flex items-center gap-2.5 pt-2">
              <div className="h-12 w-12 rounded-full bg-wash bt-skeleton" />
              <div className="h-10 w-28 rounded-full bg-wash bt-skeleton" />
              <div className="h-10 w-24 rounded-full bg-wash bt-skeleton" />
            </div>
          </div>
        </div>
      )}
      <TrackRowsSkeleton rows={rows} numbered={!phone} phone={phone} />
    </div>
  );
}
