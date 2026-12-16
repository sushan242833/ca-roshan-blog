import { adToBs, formatAdDate, parseIsoDate } from "@/lib/nepali-date";

// Dates on the public notices: only "Released on", the authority's date (AD,
// with BS). "Posted on" (when it appeared on this site) is shown in the admin
// only; publicly it just drives the "New" badge and the "Recently posted" sort.

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function bsLabel(isoDate: string): string | null {
  return adToBs(isoDate)?.label ?? null;
}

/** "Released on 12 Dec 2026 (26 Mangsir 2083 BS)" on one line. */
export function releasedOnInline(isoDate: string): string {
  const bs = bsLabel(isoDate);
  return `Released on ${formatAdDate(isoDate)}${bs ? ` (${bs} BS)` : ""}`;
}

/** "2026-12" for grouping by month, or the input when it is not a date. */
export function monthKey(isoDate: string): string {
  const parts = parseIsoDate(isoDate);
  return parts ? `${parts.year}-${parts.month}` : isoDate;
}

/** "December 2026". */
export function monthLabel(isoDate: string): string {
  const parts = parseIsoDate(isoDate);
  return parts ? `${MONTHS[parts.month - 1]} ${parts.year}` : isoDate;
}

/** The timeline's date: "14 Dec 2026" over "29 Mangsir 2083". */
export function NoticeDateStack({ releasedOn }: { releasedOn: string }) {
  const bs = bsLabel(releasedOn);
  return (
    <div data-testid="notice-dates" className="text-right leading-snug">
      <p className="text-sm font-semibold text-brand-navy">{formatAdDate(releasedOn)}</p>
      {bs && <p className="mt-0.5 text-xs text-gray-500">{bs}</p>}
    </div>
  );
}

/** "15 Dec 2026 / 30 Mangsir 2083 BS", the AD date in bold. */
export function NoticeDateInline({ releasedOn }: { releasedOn: string }) {
  const bs = bsLabel(releasedOn);
  return (
    <p className="text-sm text-gray-500" data-testid="notice-dates">
      <span className="font-semibold text-brand-navy">{formatAdDate(releasedOn)}</span>
      {bs && <> / {bs} BS</>}
    </p>
  );
}
