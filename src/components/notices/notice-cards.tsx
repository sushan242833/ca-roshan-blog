"use client";

import type { MouseEvent, ReactNode } from "react";
import { isNewNotice, noticeSharePath } from "@/lib/notices";
import type { NoticeSummary } from "@/types/notice";
import {
  NoticeAuthorityPill,
  NoticeFormatIcon,
  NoticeNewBadge,
  NoticePinnedBadge,
} from "./notice-badges";
import { NoticeDateInline, NoticeDateStack, releasedOnInline } from "./notice-dates";
import { openNotice } from "./notice-url-state";

/**
 * A real link to the notice (so it can be opened in a new tab, and crawlers
 * find it); a plain click opens the popup in place instead.
 */
function NoticeLink({
  notice,
  className,
  children,
}: {
  notice: NoticeSummary;
  className: string;
  children: ReactNode;
}) {
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openNotice(notice.slug);
  }
  return (
    <a href={noticeSharePath(notice.slug)} onClick={onClick} className={className} data-testid="notice-link">
      {children}
    </a>
  );
}

function Reference({ referenceNo }: { referenceNo: string | null }) {
  if (!referenceNo) return null;
  return <span className="min-w-0 truncate text-sm text-gray-500">Ref: {referenceNo}</span>;
}

/**
 * One notice on the "All Notices" timeline: from md, the released date on the
 * left, a dot on the line (teal while the notice is new) and the card.
 * Below md, the card alone, with the date inside it.
 */
export function NoticeTimelineRow({
  notice,
  now,
  last = false,
}: {
  notice: NoticeSummary;
  now?: Date;
  /** The last row of its month: the line stops at its card. */
  last?: boolean;
}) {
  const isNew = isNewNotice(notice.postedAt, now);
  return (
    <li className="md:grid md:grid-cols-[9.5rem_2.5rem_minmax(0,1fr)]">
      <div className="hidden pt-5 md:block">
        <NoticeDateStack releasedOn={notice.releasedOn} />
      </div>
      <div className="relative hidden md:block" aria-hidden="true">
        <span
          className={`absolute left-1/2 top-0 w-px -translate-x-1/2 bg-gray-200 ${last ? "bottom-0" : "-bottom-5"}`}
        />
        <span
          data-testid="timeline-dot"
          className={`absolute left-1/2 top-[1.6rem] h-3 w-3 -translate-x-1/2 rounded-full ring-4 ring-[#f8f9ff] ${
            isNew ? "bg-brand-teal" : "bg-gray-300"
          }`}
        />
      </div>
      <NoticeLink
        notice={notice}
        className="group flex items-start gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-brand-teal focus-visible:border-brand-teal focus-visible:outline-none md:gap-5 md:p-6"
      >
        <NoticeFormatIcon format={notice.format} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <h3 className="line-clamp-3 min-w-0 text-base font-semibold leading-snug text-brand-navy transition-colors group-hover:text-brand-teal md:line-clamp-2 md:text-[17px]">
              {notice.title}
            </h3>
            {isNew && <NoticeNewBadge />}
          </div>
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <NoticeAuthorityPill authority={notice.authority} />
            <Reference referenceNo={notice.referenceNo} />
          </div>
          {/* Mobile: the date sits in the card. */}
          <p className="mt-2 text-xs text-gray-500 md:hidden">{releasedOnInline(notice.releasedOn)}</p>
        </div>
      </NoticeLink>
    </li>
  );
}

/** A card in the Pinned Notices panel. */
export function PinnedNoticeCard({ notice, now }: { notice: NoticeSummary; now?: Date }) {
  const isNew = isNewNotice(notice.postedAt, now);
  return (
    <NoticeLink
      notice={notice}
      className="group flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-brand-teal focus-visible:border-brand-teal focus-visible:outline-none md:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <NoticePinnedBadge />
          {isNew && <NoticeNewBadge />}
        </div>
        <NoticeFormatIcon format={notice.format} size="sm" />
      </div>
      <h3 className="mt-4 line-clamp-3 font-serif text-lg font-bold leading-snug text-brand-navy transition-colors group-hover:text-brand-teal md:text-xl">
        {notice.title}
      </h3>
      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-gray-200 pt-4">
          <div className="flex min-w-0 items-center gap-3">
            <NoticeAuthorityPill authority={notice.authority} />
            <Reference referenceNo={notice.referenceNo} />
          </div>
          <NoticeDateInline releasedOn={notice.releasedOn} />
        </div>
      </div>
    </NoticeLink>
  );
}
