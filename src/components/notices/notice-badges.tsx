import { Pin } from "lucide-react";
import {
  NOTICE_FORMAT_BADGE,
  NOTICE_NEW_BADGE,
  NOTICE_PINNED_BADGE,
  NOTICE_STATUS_PILL,
} from "@/lib/notices";
import type { NoticeAuthority, NoticeDisplayStatus, NoticeFormat } from "@/types/notice";

// Badges shared by the admin and the public pages. Colours come from
// lib/notices.ts only.

export function NoticeFormatBadge({ format }: { format: NoticeFormat }) {
  const badge = NOTICE_FORMAT_BADGE[format];
  const Icon = badge.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
    >
      <Icon size={12} aria-hidden="true" />
      {badge.label}
    </span>
  );
}

export function NoticeStatusPill({ status }: { status: NoticeDisplayStatus }) {
  const pill = NOTICE_STATUS_PILL[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${pill.className}`}
    >
      {pill.label}
    </span>
  );
}

export function NoticePinnedBadge() {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${NOTICE_PINNED_BADGE.className}`}
    >
      <Pin size={12} aria-hidden="true" />
      {NOTICE_PINNED_BADGE.label}
    </span>
  );
}

export function NoticeNewBadge() {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold ${NOTICE_NEW_BADGE.className}`}
    >
      {NOTICE_NEW_BADGE.label}
    </span>
  );
}

/** Short authority name on one line; the full name is the tooltip. */
export function NoticeAuthorityPill({ authority }: { authority: NoticeAuthority | null }) {
  if (!authority) return null;
  return (
    <span
      title={authority.name}
      data-testid="authority-pill"
      className="inline-flex max-w-full shrink-0 items-center truncate whitespace-nowrap rounded bg-[#E9EEF7] px-2 py-0.5 text-xs font-semibold text-[#4A5A70]"
    >
      {authority.shortName}
    </span>
  );
}

/** Square tile with the format icon, in the format's colours. */
export function NoticeFormatIcon({
  format,
  size = "md",
}: {
  format: NoticeFormat;
  size?: "sm" | "md";
}) {
  const badge = NOTICE_FORMAT_BADGE[format];
  const Icon = badge.icon;
  const box = size === "sm" ? "h-9 w-9 rounded-md" : "h-11 w-11 rounded-lg";
  return (
    <span
      className={`flex shrink-0 items-center justify-center ${box} ${badge.className}`}
      aria-label={`${badge.label} notice`}
      role="img"
    >
      <Icon size={size === "sm" ? 16 : 18} aria-hidden="true" />
    </span>
  );
}
