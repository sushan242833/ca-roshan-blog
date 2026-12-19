import NepaliDate, { dateConfigMap } from "nepali-date-converter";

// Date helpers for notices. Every calendar date is a "YYYY-MM-DD" string read
// part by part: `new Date("YYYY-MM-DD")` parses as UTC midnight, which is the
// previous day anywhere west of Greenwich. Times are always shown and entered
// in Asia/Kathmandu (UTC+05:45 all year; Nepal has no daylight saving), so a
// fixed offset is exact and does not depend on the browser's zone.

export const BS_MONTHS = [
  "Baisakh",
  "Jestha",
  "Asar",
  "Shrawan",
  "Bhadra",
  "Aswin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
] as const;

const AD_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Years the converter's data table covers. */
export const BS_MIN_YEAR = 2000;
export const BS_MAX_YEAR = 2090;

export const KATHMANDU_OFFSET = "+05:45";
const KATHMANDU_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export interface DateParts {
  year: number;
  /** 1-based. */
  month: number;
  day: number;
}

export interface BsDate extends DateParts {
  /** e.g. "26 Mangsir 2083". */
  label: string;
}

function pad(value: number, length = 2): string {
  return String(value).padStart(length, "0");
}

export function toIsoDate({ year, month, day }: DateParts): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** Parses "YYYY-MM-DD" into parts; null unless it is a real calendar date. */
export function parseIsoDate(value: string): DateParts | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function bsMonthName(month: number): string {
  return BS_MONTHS[month - 1] ?? "";
}

export function formatBsDate({ year, month, day }: DateParts): string {
  return `${pad(day)} ${bsMonthName(month)} ${year}`;
}

/** Days in a BS month (month is 1-based); 0 outside the supported years. */
export function daysInBsMonth(year: number, month: number): number {
  const config = dateConfigMap[String(year)];
  const name = BS_MONTHS[month - 1];
  if (!config || !name) return 0;
  return config[name];
}

/** "2026-12-12" -> { year: 2083, month: 8, day: 26, label: "26 Mangsir 2083" }. */
export function adToBs(isoDate: string): BsDate | null {
  const parts = parseIsoDate(isoDate);
  if (!parts) return null;
  try {
    // Local noon: the converter reads the local calendar fields, and noon is
    // never skipped by a daylight-saving jump.
    const bs = NepaliDate.fromAD(
      new Date(parts.year, parts.month - 1, parts.day, 12),
    ).getBS();
    const result = { year: bs.year, month: bs.month + 1, day: bs.date };
    if (result.year < BS_MIN_YEAR || result.year > BS_MAX_YEAR) return null;
    return { ...result, label: formatBsDate(result) };
  } catch {
    return null;
  }
}

/** (2083, 8, 26) -> "2026-12-12". Month is 1-based. Null if invalid. */
export function bsToAd(year: number, month: number, day: number): string | null {
  const days = daysInBsMonth(year, month);
  if (days === 0 || !Number.isInteger(day) || day < 1 || day > days) {
    return null;
  }
  try {
    const ad = new NepaliDate(year, month - 1, day).getAD();
    return toIsoDate({ year: ad.year, month: ad.month + 1, day: ad.date });
  } catch {
    return null;
  }
}

/** "2026-12-12" + 3 days -> "2026-12-15". Null if the input is invalid. */
export function addDaysToIsoDate(isoDate: string, days: number): string | null {
  const parts = parseIsoDate(isoDate);
  if (!parts) return null;
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days));
  return toIsoDate({
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  });
}

/** "2026-12-12" -> "12 Dec 2026". Returns the input unchanged if invalid. */
export function formatAdDate(isoDate: string): string {
  const parts = parseIsoDate(isoDate);
  if (!parts) return isoDate;
  return `${pad(parts.day)} ${AD_MONTHS_SHORT[parts.month - 1]} ${parts.year}`;
}

/** "2026-12-12" -> "12 Dec 2026 (26 Mangsir 2083 BS)". */
export function formatAdWithBs(isoDate: string): string {
  const bs = adToBs(isoDate);
  const ad = formatAdDate(isoDate);
  return bs ? `${ad} (${bs.label} BS)` : ad;
}

// ---------------------------------------------------------------------------
// Asia/Kathmandu time
// ---------------------------------------------------------------------------

/** The Kathmandu wall-clock fields of an instant, read from a shifted UTC date. */
function kathmanduFields(instant: Date) {
  const shifted = new Date(instant.getTime() + KATHMANDU_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

/** Today's date in Kathmandu, "YYYY-MM-DD". */
export function todayInKathmandu(now: Date = new Date()): string {
  return toIsoDate(kathmanduFields(now));
}

function parseInstant(iso: string): Date | null {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The Kathmandu calendar date of an ISO instant, "YYYY-MM-DD". */
export function kathmanduDateOf(iso: string): string | null {
  const date = parseInstant(iso);
  return date ? toIsoDate(kathmanduFields(date)) : null;
}

/** ISO instant -> "YYYY-MM-DDTHH:mm" in Kathmandu (a datetime-local value). */
export function isoToKathmanduInput(iso: string | null): string {
  if (!iso) return "";
  const date = parseInstant(iso);
  if (!date) return "";
  const f = kathmanduFields(date);
  return `${toIsoDate(f)}T${pad(f.hour)}:${pad(f.minute)}`;
}

/** "YYYY-MM-DDTHH:mm" read as Kathmandu time -> ISO with the +05:45 offset. */
export function kathmanduInputToIso(value: string): string | null {
  const match = LOCAL_DATE_TIME_PATTERN.exec(value);
  if (!match || !parseIsoDate(`${match[1]}-${match[2]}-${match[3]}`)) {
    return null;
  }
  return `${value}:00${KATHMANDU_OFFSET}`;
}

/** Epoch ms of a Kathmandu datetime-local value. */
export function kathmanduInputToTime(value: string): number | null {
  const iso = kathmanduInputToIso(value);
  return iso ? new Date(iso).getTime() : null;
}

function formatTime(hour: number, minute: number): string {
  const suffix = hour < 12 ? "AM" : "PM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${pad(minute)} ${suffix}`;
}

/** "YYYY-MM-DDTHH:mm" (Kathmandu) -> "13 Dec 2026, 10:30 AM". */
export function formatKathmanduInput(value: string): string {
  const match = LOCAL_DATE_TIME_PATTERN.exec(value);
  if (!match) return value;
  const date = formatAdDate(`${match[1]}-${match[2]}-${match[3]}`);
  return `${date}, ${formatTime(Number(match[4]), Number(match[5]))}`;
}

/** ISO instant -> "13 Dec 2026, 10:30 AM" in Kathmandu time. */
export function formatKathmanduDateTime(iso: string): string {
  const value = isoToKathmanduInput(iso);
  return value ? formatKathmanduInput(value) : "";
}
