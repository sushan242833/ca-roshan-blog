"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useOptimistic,
  useState,
  useTransition,
  type MouseEvent,
  type ReactNode,
} from "react";
import { noticesFilterPath } from "@/lib/notices";
import type { NoticeAuthority } from "@/types/notice";

const PILL =
  "inline-flex items-center rounded-full border px-4 py-1.5 text-sm font-medium transition-colors";
const ACTIVE = "border-brand-teal bg-brand-teal text-white";
const IDLE =
  "border-gray-200 bg-white text-brand-navy hover:border-brand-teal hover:text-brand-teal";

/*
 * State model. The URL is the only source of truth: ?authority=<slug>&page=N
 * is read on the server, which renders the list, so a filtered list can be
 * bookmarked, shared and reached with Back. The one piece of client state is
 * the switch in flight: which chip was just chosen and whether its list is
 * still on the way. useOptimistic shows that choice at once and falls back
 * to the URL's value by itself when the navigation ends (or fails).
 */
interface FilterState {
  /** The chip to highlight: the one just chosen, else the URL's. */
  selected: string;
  /** A switch is in flight; the list on screen is the previous one. */
  pending: boolean;
  select: (slug: string, href: string) => void;
}

const FilterContext = createContext<FilterState | null>(null);

/** Wraps the filter and the list so both see the same in-flight switch. */
export function NoticeFilterProvider({
  active,
  children,
}: {
  /** The authority in the URL; "" = all. */
  active: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useOptimistic(active);

  const select = (slug: string, href: string) => {
    startTransition(() => {
      setSelected(slug);
      router.push(href, { scroll: false });
    });
  };

  return (
    <FilterContext.Provider value={{ selected, pending, select }}>
      {children}
    </FilterContext.Provider>
  );
}

/** The list: dimmed and marked busy while the next authority's list loads. */
export function NoticeListRegion({ children }: { children: ReactNode }) {
  const pending = useContext(FilterContext)?.pending ?? false;
  return (
    <div
      aria-busy={pending || undefined}
      className={`transition-opacity duration-200 ${pending ? "pointer-events-none opacity-50" : ""}`}
    >
      {children}
    </div>
  );
}

// Ctrl/Cmd/Shift/middle click keep the browser's own behaviour (new tab...).
function isPlainClick(event: MouseEvent): boolean {
  return (
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
  );
}

/**
 * The notices page is dynamic, so a default <Link> prefetch stops short of the list
 * itself. Once the user shows intent (hover, focus or touch) the whole
 * filtered page is prefetched, so by the click it is usually already here.
 * Not on viewport entry: that would render every authority's list for each
 * visitor.
 */
function FilterChip({
  slug,
  title,
  selected,
  children,
}: {
  slug: string;
  title: string;
  selected: boolean;
  children: ReactNode;
}) {
  const filter = useContext(FilterContext);
  const [intent, setIntent] = useState(false);
  const showIntent = () => setIntent(true);
  const href = noticesFilterPath(slug);

  return (
    <Link
      href={href}
      prefetch={intent && !selected}
      onMouseEnter={showIntent}
      onFocus={showIntent}
      onTouchStart={showIntent}
      onClick={(event) => {
        if (!filter || selected || !isPlainClick(event)) return;
        event.preventDefault();
        filter.select(slug, href);
      }}
      scroll={false}
      title={title}
      aria-current={selected ? "page" : undefined}
      className={`${PILL} ${selected ? ACTIVE : IDLE}`}
    >
      {children}
    </Link>
  );
}

/**
 * "All / IRD / ICAN / NRB ..." above the notice list. Real links to
 * /resource-materials?authority=<slug>, so it works without JavaScript; choosing one
 * always starts again at page 1. Inside a NoticeFilterProvider the chosen
 * chip lights up at once instead of when the new list arrives.
 */
export default function NoticeAuthorityFilter({
  authorities,
  active,
}: {
  authorities: NoticeAuthority[];
  /** The authority in the URL; "" = all. */
  active: string;
}) {
  const selected = useContext(FilterContext)?.selected ?? active;
  if (authorities.length === 0) return null;

  const options = [
    { slug: "", label: "All", title: "Notices from every authority" },
    ...authorities.map((authority) => ({
      slug: authority.slug,
      label: authority.shortName || authority.name,
      title: authority.name,
    })),
  ];

  return (
    <nav aria-label="Filter notices by authority" className="mb-10">
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => (
          <li key={option.slug || "all"}>
            <FilterChip slug={option.slug} title={option.title} selected={option.slug === selected}>
              {option.label}
            </FilterChip>
          </li>
        ))}
      </ul>
    </nav>
  );
}
