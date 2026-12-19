"use client";

import { useId, useState } from "react";
import { CalendarDays, X } from "lucide-react";
import {
  BS_MONTHS,
  adToBs,
  bsToAd,
  daysInBsMonth,
  formatAdDate,
} from "@/lib/nepali-date";

export const BS_YEAR_MIN = 2070;
export const BS_YEAR_MAX = 2090;

type Mode = "AD" | "BS";

interface BsDraft {
  year: number | null;
  month: number | null;
  day: number | null;
}

interface AdBsDateFieldProps {
  /** Accessible name; also prefixes the select labels in BS mode. */
  label: string;
  /** AD "YYYY-MM-DD", or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  /** Inclusive AD bounds, "YYYY-MM-DD". */
  min?: string;
  max?: string;
  /** Shows a clear button when a value is set. */
  clearable?: boolean;
  invalid?: boolean;
  /** Hides the "equals" line under the field (compact toolbars). */
  hideEquivalent?: boolean;
  id?: string;
}

function draftFromValue(value: string): BsDraft {
  const bs = value ? adToBs(value) : null;
  return bs
    ? { year: bs.year, month: bs.month, day: bs.day }
    : { year: null, month: null, day: null };
}

function outOfRange(value: string, min?: string, max?: string): string | null {
  if (min && value < min) return `Choose ${formatAdDate(min)} or later.`;
  if (max && value > max) return `Choose ${formatAdDate(max)} or earlier.`;
  return null;
}

const selectClass =
  "min-w-0 rounded border border-brand-muted bg-white px-2 py-2 text-[14px] tabular-nums text-[#121c2a] " +
  "focus:border-brand-teal-dark focus:outline-none focus:ring-1 focus:ring-brand-teal-dark";

// A date picker that accepts either calendar. The stored value is always the
// AD date; BS is only a way to enter and read it. Dates are shown as
// "12 Dec 2026", never in the browser's locale format.
export default function AdBsDateField({
  label,
  value,
  onChange,
  min,
  max,
  clearable = false,
  invalid = false,
  hideEquivalent = false,
  id,
}: AdBsDateFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [mode, setMode] = useState<Mode>("AD");
  const [draft, setDraft] = useState<BsDraft>(() => draftFromValue(value));
  const [syncedValue, setSyncedValue] = useState(value);
  const [rangeError, setRangeError] = useState<string | null>(null);

  // A value set from outside (form reset, clear) re-seeds the BS selects.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setDraft(draftFromValue(value));
    setRangeError(null);
  }

  function emit(next: string) {
    if (next) {
      const error = outOfRange(next, min, max);
      setRangeError(error);
      if (error) return;
    } else {
      setRangeError(null);
    }
    setSyncedValue(next);
    onChange(next);
  }

  function updateDraft(patch: Partial<BsDraft>) {
    const next = { ...draft, ...patch };
    if (next.year && next.month && next.day) {
      // Keep the day inside the month after a year or month change.
      next.day = Math.min(next.day, daysInBsMonth(next.year, next.month));
    }
    setDraft(next);
    if (next.year && next.month && next.day) {
      const ad = bsToAd(next.year, next.month, next.day);
      if (ad) emit(ad);
    }
  }

  const bs = value ? adToBs(value) : null;
  const dayCount =
    draft.year && draft.month ? daysInBsMonth(draft.year, draft.month) : 32;
  const borderClass = invalid || rangeError ? "border-red-400" : "border-brand-muted";

  return (
    <div>
      <div className="flex items-stretch gap-2">
        <div className="min-w-0 flex-1">
          {mode === "AD" ? (
            <div
              className={`relative flex items-center rounded border ${borderClass} bg-white focus-within:border-brand-teal-dark focus-within:ring-1 focus-within:ring-brand-teal-dark`}
            >
              <span
                className={`pointer-events-none flex-1 truncate px-3 py-2 text-[14px] tabular-nums ${
                  value ? "text-[#121c2a]" : "text-[#566475]/70"
                }`}
                aria-hidden="true"
              >
                {value ? formatAdDate(value) : "Select date"}
              </span>
              <CalendarDays
                size={16}
                className="pointer-events-none mr-3 shrink-0 text-[#566475]"
                aria-hidden="true"
              />
              {/* The native picker sits invisibly over the display, so a tap
                  opens it while the text stays "12 Dec 2026". */}
              <input
                id={fieldId}
                type="date"
                aria-label={label}
                aria-invalid={invalid || Boolean(rangeError) || undefined}
                value={value}
                min={min}
                max={max}
                onClick={(event) => {
                  try {
                    event.currentTarget.showPicker?.();
                  } catch {
                    // Not allowed (e.g. not a user gesture); typing still works.
                  }
                }}
                onChange={(event) => emit(event.target.value)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          ) : (
            <div className="grid grid-cols-[1fr_1.4fr_0.8fr] gap-1.5">
              <select
                aria-label={`${label} BS year`}
                value={draft.year ?? ""}
                onChange={(event) =>
                  updateDraft({ year: event.target.value ? Number(event.target.value) : null })
                }
                className={selectClass}
              >
                <option value="">Year</option>
                {Array.from({ length: BS_YEAR_MAX - BS_YEAR_MIN + 1 }, (_, index) => {
                  const year = BS_YEAR_MAX - index;
                  return (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  );
                })}
              </select>
              <select
                aria-label={`${label} BS month`}
                value={draft.month ?? ""}
                onChange={(event) =>
                  updateDraft({ month: event.target.value ? Number(event.target.value) : null })
                }
                className={selectClass}
              >
                <option value="">Month</option>
                {BS_MONTHS.map((name, index) => (
                  <option key={name} value={index + 1}>
                    {name}
                  </option>
                ))}
              </select>
              <select
                aria-label={`${label} BS day`}
                value={draft.day ?? ""}
                onChange={(event) =>
                  updateDraft({ day: event.target.value ? Number(event.target.value) : null })
                }
                className={selectClass}
              >
                <option value="">Day</option>
                {Array.from({ length: dayCount }, (_, index) => {
                  const day = index + 1;
                  const ad =
                    draft.year && draft.month ? bsToAd(draft.year, draft.month, day) : null;
                  const disabled = Boolean(ad && outOfRange(ad, min, max));
                  return (
                    <option key={day} value={day} disabled={disabled}>
                      {String(day).padStart(2, "0")}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>

        {clearable && value && (
          <button
            type="button"
            onClick={() => {
              setDraft({ year: null, month: null, day: null });
              emit("");
            }}
            aria-label={`Clear ${label}`}
            className="shrink-0 rounded border border-brand-muted px-2 text-[#566475] transition-colors hover:text-red-600"
          >
            <X size={14} />
          </button>
        )}

        <div
          role="group"
          aria-label={`${label} calendar`}
          className="flex shrink-0 overflow-hidden rounded border border-brand-muted text-[12px] font-semibold"
        >
          {(["AD", "BS"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => {
                if (option === "BS") setDraft(draftFromValue(value));
                setRangeError(null);
                setMode(option);
              }}
              className={`px-2.5 transition-colors ${
                mode === option
                  ? "bg-brand-teal-dark text-white"
                  : "bg-white text-[#566475] hover:text-brand-teal-dark"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {rangeError ? (
        <p className="mt-1.5 text-[12px] text-red-600">{rangeError}</p>
      ) : (
        !hideEquivalent &&
        value && (
          <p className="mt-1.5 text-[12px] tabular-nums text-[#566475]" data-testid="date-equivalent">
            {mode === "AD"
              ? bs
                ? `${bs.label} BS`
                : null
              : `${formatAdDate(value)} AD`}
          </p>
        )
      )}
    </div>
  );
}
