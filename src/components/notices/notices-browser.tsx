"use client";

import Link from "next/link";
import { Inbox, Pin } from "lucide-react";
import Pagination from "@/components/blogs/pagination";
import { PUBLIC_NOTICES_PER_PAGE } from "@/lib/constants";
import { NOTICES_PATH, type PublicNoticeFilters } from "@/lib/notices";
import type { NoticeSummary, PublicNoticeListResponse } from "@/types/notice";
import { NoticeTimelineRow, PinnedNoticeCard } from "./notice-cards";
import { monthKey, monthLabel } from "./notice-dates";

function SectionTitle({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-1 self-stretch rounded-full bg-brand-teal" />
      <h2 className="flex items-center gap-2 font-serif text-2xl font-bold text-brand-navy">
        {icon}
        {children}
      </h2>
    </div>
  );
}

interface MonthGroup {
  key: string;
  /** "December 2026". */
  label: string;
  items: NoticeSummary[];
}

/** Consecutive notices released in the same month, in the API's order (newest released first). */
function groupByMonth(items: NoticeSummary[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const notice of items) {
    const key = monthKey(notice.releasedOn);
    const current = groups[groups.length - 1];
    if (current && current.key === key) current.items.push(notice);
    else groups.push({ key, label: monthLabel(notice.releasedOn), items: [notice] });
  }
  return groups;
}

export function NoticesEmptyState({ filtered = false }: { filtered?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-gray-200 bg-white px-6 py-20 text-center">
      <Inbox size={32} className="text-gray-300" aria-hidden="true" />
      <p className="font-serif text-xl font-bold text-brand-navy">
        {filtered ? "Nothing from this authority yet" : "Nothing yet"}
      </p>
      {filtered ? (
        <Link
          href={NOTICES_PATH}
          scroll={false}
          className="text-sm font-medium text-brand-teal hover:underline"
        >
          Show notices from every authority
        </Link>
      ) : (
        <p className="text-sm text-gray-500">New notices and circulars will appear here.</p>
      )}
    </div>
  );
}

/** The list part of /resource-materials: Pinned Notices, All Notices, pagination. */
export default function NoticesBrowser({
  data,
  filters,
  authorityName = null,
  nowIso,
}: {
  data: PublicNoticeListResponse;
  /** The page, and the authority the list is filtered to ("" = all). */
  filters: PublicNoticeFilters;
  /** The filtered authority's full name, for the list heading. */
  authorityName?: string | null;
  /** The server's clock for the "New" badge, so server and browser agree. */
  nowIso: string;
}) {
  const now = new Date(nowIso);
  // Pinned notices come only with page 1.
  const pinned = filters.page === 1 ? data.pinned : [];
  const { total } = data.pagination;

  if (pinned.length === 0 && data.items.length === 0) {
    return <NoticesEmptyState filtered={Boolean(filters.authority)} />;
  }

  const groups = groupByMonth(data.items);

  return (
    <div className="space-y-12 md:space-y-14">
      {pinned.length > 0 && (
        <section
          aria-labelledby="pinned-notices"
          data-testid="pinned-section"
          className="rounded-2xl border border-[#DCE5F4] bg-[#EEF3FC] p-5 md:p-8"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="flex items-center gap-3 font-serif text-2xl font-bold text-brand-navy">
              <Pin size={20} className="text-brand-teal" aria-hidden="true" />
              <span id="pinned-notices">Pinned Notices</span>
            </h2>
            <span className="hidden text-sm font-medium text-brand-teal sm:inline">Priority Circulars</span>
          </div>
          <div className="mt-6 grid gap-5 md:grid-cols-2 md:gap-6">
            {pinned.map((notice) => (
              <PinnedNoticeCard key={notice.id} notice={notice} now={now} />
            ))}
          </div>
        </section>
      )}

      {data.items.length > 0 && (
        <section aria-labelledby="all-notices">
          <SectionTitle>
            <span id="all-notices">{authorityName ? `Resource Materials from ${authorityName}` : "All Resource Materials"}</span>
          </SectionTitle>
          <div className="mt-6 space-y-10 md:mt-8">
            {groups.map((group) => (
              <div key={group.key}>
                <div className="mb-5 flex items-center gap-6 md:mb-6">
                  <h3 className="shrink-0 font-serif text-xl font-bold text-brand-navy md:text-2xl">
                    {group.label}
                  </h3>
                  <div className="h-px flex-1 bg-gray-200" aria-hidden="true" />
                </div>
                <ol className="space-y-4 md:space-y-5">
                  {group.items.map((notice, index) => (
                    <NoticeTimelineRow
                      key={notice.id}
                      notice={notice}
                      now={now}
                      last={index === group.items.length - 1}
                    />
                  ))}
                </ol>
              </div>
            ))}
          </div>
          <div className="hidden md:block">
            <Pagination
              currentPage={filters.page}
              totalCount={total}
              limit={PUBLIC_NOTICES_PER_PAGE}
              basePath={NOTICES_PATH}
              extraParams={{ authority: filters.authority }}
            />
          </div>
          <div className="md:hidden">
            <Pagination
              currentPage={filters.page}
              totalCount={total}
              limit={PUBLIC_NOTICES_PER_PAGE}
              basePath={NOTICES_PATH}
              extraParams={{ authority: filters.authority }}
              variant="compact"
            />
          </div>
        </section>
      )}
    </div>
  );
}
