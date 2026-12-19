"use client";

import { useId, useMemo, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import Spinner from "@/components/ui/spinner";
import {
  MAX_AUTHORITY_NAME_LENGTH,
  MAX_AUTHORITY_SHORT_NAME_LENGTH,
} from "@/lib/constants";
import type { NoticeAuthority, NoticeAuthorityPayload } from "@/types/notice";

interface AuthorityComboboxProps {
  id?: string;
  authorities: NoticeAuthority[];
  value: string;
  onChange: (authorityId: string) => void;
  /** Creates an authority (parent handles the API) and returns it. */
  onCreate: (payload: NoticeAuthorityPayload) => Promise<NoticeAuthority>;
  invalid?: boolean;
}

const inputClass =
  "w-full rounded border bg-white px-3 py-2 text-[14px] text-[#121c2a] placeholder:text-[#566475]/70 " +
  "focus:border-brand-teal-dark focus:outline-none focus:ring-1 focus:ring-brand-teal-dark";

function labelOf(authority: NoticeAuthority): string {
  return `${authority.shortName} – ${authority.name}`;
}

// Typeahead for the issuing authority, modelled on TagCombobox, with an
// inline form to add an authority that is not in the list yet.
export default function AuthorityCombobox({
  id,
  authorities,
  value,
  onChange,
  onCreate,
  invalid = false,
}: AuthorityComboboxProps) {
  const listboxId = useId();
  const selected = authorities.find((authority) => authority.id === value) ?? null;
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const text = query ?? (selected ? labelOf(selected) : "");
  const filtered = useMemo(() => {
    const q = (query ?? "").trim().toLowerCase();
    if (!q) return authorities;
    return authorities.filter(
      (authority) =>
        authority.name.toLowerCase().includes(q) ||
        authority.shortName.toLowerCase().includes(q),
    );
  }, [authorities, query]);

  function choose(authority: NoticeAuthority) {
    onChange(authority.id);
    setQuery(null);
    setOpen(false);
  }

  function startAdding() {
    setName((query ?? "").trim());
    setShortName("");
    setCreateError("");
    setAdding(true);
    setOpen(false);
  }

  async function submitNew() {
    const payload = { name: name.trim(), shortName: shortName.trim() };
    if (!payload.name || !payload.shortName) {
      setCreateError("Enter both a name and a short name.");
      return;
    }
    setIsCreating(true);
    setCreateError("");
    try {
      const created = await onCreate(payload);
      choose(created);
      setAdding(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Failed to add authority.");
    } finally {
      setIsCreating(false);
    }
  }

  const borderClass = invalid ? "border-red-400" : "border-brand-muted";

  return (
    <div>
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-invalid={invalid || undefined}
          value={text}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          // Delay so a click on an option registers before blur.
          onBlur={() =>
            window.setTimeout(() => {
              setOpen(false);
              setQuery(null);
            }, 120)
          }
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "Enter") {
              event.preventDefault();
              if (filtered.length === 1) choose(filtered[0]);
            }
          }}
          placeholder="Search authorities…"
          className={`${inputClass} ${borderClass} pr-8`}
        />
        <ChevronDown
          size={16}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#566475]"
          aria-hidden="true"
        />

        {open && (
          <ul
            id={listboxId}
            role="listbox"
            className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-md border border-gray-200 bg-white py-1 shadow-lg"
          >
            {filtered.map((authority) => (
              <li key={authority.id} role="option" aria-selected={authority.id === value}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(authority)}
                  className="flex w-full items-baseline gap-2 px-3 py-1.5 text-left text-sm hover:bg-gray-50"
                >
                  <span className="font-medium text-brand-navy">{authority.shortName}</span>
                  <span className="truncate text-gray-500">{authority.name}</span>
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="px-3 py-1.5 text-sm text-gray-400">No matching authority</li>
            )}
            <li className="border-t border-gray-100">
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={startAdding}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-brand-teal hover:bg-brand-teal/5"
              >
                <Plus size={14} aria-hidden="true" />
                Add new authority
              </button>
            </li>
          </ul>
        )}
      </div>

      {!adding && (
        <button
          type="button"
          onClick={startAdding}
          className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-brand-teal-dark hover:underline"
        >
          <Plus size={12} aria-hidden="true" />
          Add new authority
        </button>
      )}

      {adding && (
        <div className="mt-2 space-y-2 rounded-md border border-brand-muted bg-[#f8f9ff] p-3">
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={MAX_AUTHORITY_NAME_LENGTH}
            placeholder="Full name, e.g. Inland Revenue Department"
            aria-label="New authority name"
            className={`${inputClass} border-brand-muted`}
          />
          <input
            type="text"
            value={shortName}
            onChange={(event) => setShortName(event.target.value)}
            maxLength={MAX_AUTHORITY_SHORT_NAME_LENGTH}
            placeholder="Short name, e.g. IRD"
            aria-label="New authority short name"
            className={`${inputClass} border-brand-muted`}
          />
          {createError && <p className="text-[12px] text-red-600">{createError}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdding(false)}
              disabled={isCreating}
              className="rounded border border-brand-muted bg-white px-3 py-1.5 text-[13px] font-medium text-[#121c2a] hover:border-brand-teal-dark disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                void submitNew();
              }}
              disabled={isCreating}
              className="inline-flex items-center gap-1.5 rounded bg-brand-teal-dark px-3 py-1.5 text-[13px] font-medium text-white hover:bg-brand-teal disabled:opacity-60"
            >
              {isCreating && <Spinner size={12} />}
              Add authority
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
