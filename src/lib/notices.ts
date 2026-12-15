import { AlignLeft, FileText, Image as ImageIcon, type LucideIcon } from "lucide-react";
import type {
  NoticeAdminTab,
  NoticeDisplayStatus,
  NoticeFormat,
  NoticeStatus,
} from "@/types/notice";

// Labels and badge styles for notices, in one place so the admin list, the
// editor and (in Phase 3) the public pages all read the same values.

export interface BadgeStyle {
  label: string;
  className: string;
}

export const NOTICE_FORMAT_BADGE: Record<
  NoticeFormat,
  BadgeStyle & { icon: LucideIcon }
> = {
  PDF: { label: "PDF", icon: FileText, className: "bg-[#FEF2F2] text-[#B91C1C]" },
  IMAGE: { label: "Image", icon: ImageIcon, className: "bg-[#EFF6FF] text-[#1D4ED8]" },
  TEXT: { label: "Text", icon: AlignLeft, className: "bg-[#E6F4F0] text-[#1A6B5A]" },
};

export const NOTICE_PINNED_BADGE: BadgeStyle = {
  label: "Pinned",
  className: "bg-[#1A6B5A]/10 text-[#1A6B5A]",
};

/** Defined here for Phase 3 (public list); the admin does not show it. */
export const NOTICE_NEW_BADGE: BadgeStyle = {
  label: "New",
  className: "bg-[#DCFCE7] text-[#15803D]",
};

export const NOTICE_STATUS_PILL: Record<NoticeDisplayStatus, BadgeStyle> = {
  PUBLISHED: {
    label: "Published",
    className: "border-green-200 bg-green-50 text-green-700",
  },
  DRAFT: { label: "Draft", className: "border-gray-200 bg-gray-100 text-gray-600" },
  SCHEDULED: {
    label: "Scheduled",
    className: "border-amber-200 bg-amber-50 text-amber-700",
  },
  ARCHIVED: {
    label: "Archived",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
};

export const NOTICE_STATUS_LABEL: Record<NoticeStatus, string> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};

export const NOTICE_FORMAT_FILTERS: { value: "" | Lowercase<NoticeFormat>; label: string }[] =
  [
    { value: "", label: "All types" },
    { value: "pdf", label: "PDF" },
    { value: "image", label: "Image" },
    { value: "text", label: "Text" },
  ];

export const NOTICE_TABS: { key: NoticeAdminTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "scheduled", label: "Scheduled" },
  { key: "draft", label: "Drafts" },
  { key: "pinned", label: "Pinned" },
  { key: "archived", label: "Archived" },
];

export function isNoticeAdminTab(value: string | null): value is NoticeAdminTab {
  return NOTICE_TABS.some((tab) => tab.key === value);
}

/** The public link that opens a notice; stable across edits and publishing. */
export function noticeSharePath(slug: string): string {
  return `/notices?n=${encodeURIComponent(slug)}`;
}

export const NOTICE_API = {
  list: "/v1/admin/notices",
  stats: "/v1/admin/notices/stats",
  detail: (id: string) => `/v1/admin/notices/${id}`,
  pin: (id: string) => `/v1/admin/notices/${id}/pin`,
  authorities: "/v1/notice-authorities",
  adminAuthorities: "/v1/admin/notice-authorities",
} as const;
