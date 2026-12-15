import { Pin } from "lucide-react";
import {
  NOTICE_FORMAT_BADGE,
  NOTICE_PINNED_BADGE,
  NOTICE_STATUS_PILL,
} from "@/lib/notices";
import type { NoticeDisplayStatus, NoticeFormat } from "@/types/notice";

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
