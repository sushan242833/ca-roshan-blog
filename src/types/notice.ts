// Mirror of backend/src/modules/notices/notice.dto.ts (responses) and the
// request bodies its validation accepts. Keep the two in step.

import type { PaginationMeta } from "@/types/post";

export type NoticeFormat = "PDF" | "IMAGE" | "TEXT";
export type NoticeStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
/** Status as the admin sees it: a PUBLISHED notice with a future postedAt is
 * SCHEDULED, and one past its archiveAfter date is ARCHIVED. */
export type NoticeDisplayStatus = "DRAFT" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED";
export type NoticeAdminTab =
  | "all"
  | "published"
  | "scheduled"
  | "draft"
  | "pinned"
  | "archived";

export interface NoticeAuthority {
  id: string;
  name: string;
  shortName: string;
  slug: string;
}

export interface NoticeMedia {
  id: string;
  url: string;
  mimeType: string;
  size: number;
  originalName: string;
}

export interface NoticeSummary {
  id: string;
  slug: string;
  title: string;
  format: NoticeFormat;
  summary: string | null;
  referenceNo: string | null;
  /** Date the issuing body released it, "YYYY-MM-DD" (no time zone). */
  releasedOn: string;
  /** ISO date-time, or null for a draft that was never given one. */
  postedAt: string | null;
  /** Effective pin: pinned, not expired, not archived. */
  isPinned: boolean;
  authority: NoticeAuthority | null;
}

export interface NoticeDetail extends NoticeSummary {
  content: string | null;
  /** SEO overrides; null means fall back to the title and summary. */
  metaTitle: string | null;
  metaDescription: string | null;
  media: NoticeMedia | null;
  attachments: NoticeMedia[];
}

/** GET /v1/notices: the pinned block (page 1 only) and the regular page. */
export interface PublicNoticeListResponse {
  pinned: NoticeSummary[];
  items: NoticeSummary[];
  /** Counts the regular (unpinned) notices only. */
  pagination: PaginationMeta;
}

/** GET /v1/notices/:slug, with its neighbours in the same filtered order. */
export interface PublicNoticeDetail extends NoticeDetail {
  previousSlug: string | null;
  nextSlug: string | null;
}

interface AdminNoticeFields {
  status: NoticeStatus;
  displayStatus: NoticeDisplayStatus;
  isEffectivelyPinned: boolean;
  pinUntil: string | null;
  archiveAfter: string | null;
  pinnedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AdminNoticeSummary = NoticeSummary & AdminNoticeFields;
export type AdminNoticeDetail = NoticeDetail & AdminNoticeFields;

export interface AdminNoticeListResponse {
  items: AdminNoticeSummary[];
  pagination: PaginationMeta;
}

export interface NoticeStats {
  total: number;
  published: number;
  scheduled: number;
  draft: number;
  pinned: number;
  archived: number;
}

/** Body of POST /v1/admin/notices; PATCH takes any subset. */
export interface NoticeCreatePayload {
  title: string;
  format: NoticeFormat;
  mediaId: string | null;
  content: string | null;
  summary: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  authorityId: string;
  referenceNo: string | null;
  releasedOn: string;
  /**
   * ISO 8601 with an explicit offset, e.g. "2026-12-13T10:30:00+05:45"; null
   * means "now, when published". Left out to keep the saved time.
   */
  postedAt?: string | null;
  status: NoticeStatus;
  isPinned: boolean;
  pinUntil: string | null;
  archiveAfter: string | null;
  attachmentMediaIds: string[];
}

export interface NoticeAuthorityPayload {
  name: string;
  shortName: string;
}

/** One entry of a 409 PIN_LIMIT_REACHED error's details. */
export interface PinLimitDetail {
  id: string;
  title: string;
  releasedOn: string;
}
