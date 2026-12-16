import { AlignLeft, FileText, Image as ImageIcon, type LucideIcon } from "lucide-react";
import { apiRequest, type ApiRequestOptions } from "@/lib/api";
import { cloudinaryAttachmentUrl, optimizeCloudinaryUrl } from "@/lib/article-images";
import {
  NOTICE_NEW_DAYS,
  NOTICES_REVALIDATE_SECONDS,
  PUBLIC_NOTICES_PER_PAGE,
} from "@/lib/constants";
import {
  addDaysToIsoDate,
  formatAdDate,
  kathmanduDateOf,
  todayInKathmandu,
} from "@/lib/nepali-date";
import { toPublicFileUrl } from "@/lib/pdf-url";
import type {
  NoticeAdminTab,
  NoticeDisplayStatus,
  NoticeFormat,
  NoticeMedia,
  NoticeStatus,
  NoticeSummary,
  PublicNoticeDetail,
  PublicNoticeListResponse,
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

// ---------------------------------------------------------------------------
// Public notices (Phase 3)
// ---------------------------------------------------------------------------

export const PUBLIC_NOTICE_API = {
  list: "/v1/notices",
  detail: (slug: string) => `/v1/notices/${encodeURIComponent(slug)}`,
} as const;

export type NoticeSort = "released_desc" | "released_asc" | "posted_desc";
export type NoticeFormatFilter = "" | Lowercase<NoticeFormat>;

export const DEFAULT_NOTICE_SORT: NoticeSort = "released_desc";

/**
 * What the public list asks the API for. The page has no filter controls, so
 * only `page` comes from the URL; the rest stay at their defaults.
 */
export interface PublicNoticeFilters {
  search: string;
  authority: string;
  format: NoticeFormatFilter;
  sort: NoticeSort;
  page: number;
}

export const EMPTY_PUBLIC_NOTICE_FILTERS: PublicNoticeFilters = {
  search: "",
  authority: "",
  format: "",
  sort: DEFAULT_NOTICE_SORT,
  page: 1,
};

type ParamSource =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function readParam(source: ParamSource, key: string): string {
  const value = source instanceof URLSearchParams ? source.get(key) : source[key];
  const first = Array.isArray(value) ? value[0] : value;
  return (first ?? "").trim();
}

/**
 * Reads ?page. Filter parameters from older links (search, authority,
 * format, sort) are ignored: the page no longer has controls to show or
 * clear them.
 */
export function readPublicNoticeFilters(source: ParamSource): PublicNoticeFilters {
  return {
    ...EMPTY_PUBLIC_NOTICE_FILTERS,
    page: Math.max(1, parseInt(readParam(source, "page") || "1", 10) || 1),
  };
}

/** The URL parameters for these filters, leaving out defaults. */
export function noticeFilterParams(
  filters: Partial<PublicNoticeFilters>,
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.authority) params.set("authority", filters.authority);
  if (filters.format) params.set("format", filters.format);
  if (filters.sort && filters.sort !== DEFAULT_NOTICE_SORT) params.set("sort", filters.sort);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  return params;
}

/** The public link that opens a notice, as an absolute URL for sharing. */
export function noticeShareUrl(siteUrl: string, slug: string): string {
  return `${siteUrl.replace(/\/+$/, "")}${noticeSharePath(slug)}`;
}

function listQuery(filters: PublicNoticeFilters, limit: number): string {
  const params = noticeFilterParams({ ...filters, page: 1 });
  params.set("sort", filters.sort);
  params.set("page", String(filters.page));
  params.set("limit", String(limit));
  return params.toString();
}

/** The filters prev/next walk through: everything except the page. */
function detailQuery(filters: PublicNoticeFilters): string {
  const params = noticeFilterParams({ ...filters, page: 1 });
  params.set("sort", filters.sort);
  return params.toString();
}

const CACHED: ApiRequestOptions = {
  next: { revalidate: NOTICES_REVALIDATE_SECONDS, tags: ["notices"] },
};
const UNCACHED: ApiRequestOptions = { cache: "no-store" };

/**
 * A title as the public site shows it: the first letter capitalised, the rest
 * exactly as written ("notice test 2" -> "Notice test 2"). Leading quotes or
 * brackets are skipped; a title starting with a number is left alone.
 */
export function capitalizeFirstLetter(title: string): string {
  return title.replace(/^([\s"'“‘«(\[]*)(\p{Ll})/u, (_, lead: string, letter: string) =>
    `${lead}${letter.toLocaleUpperCase()}`,
  );
}

function withDisplayTitle<T extends { title: string }>(notice: T): T {
  return { ...notice, title: capitalizeFirstLetter(notice.title) };
}

/**
 * Server fetch of one page of the public list. A search is never cached (the
 * terms are unbounded, as on /blogs); everything else is reused for 5 minutes
 * and purged at once by the admin's "notices" revalidation.
 */
export async function fetchPublicNotices(
  filters: PublicNoticeFilters,
  limit: number = PUBLIC_NOTICES_PER_PAGE,
): Promise<PublicNoticeListResponse> {
  const data = await apiRequest<PublicNoticeListResponse>(
    `${PUBLIC_NOTICE_API.list}?${listQuery(filters, limit)}`,
    filters.search ? UNCACHED : CACHED,
  );
  return {
    ...data,
    pinned: data.pinned.map(withDisplayTitle),
    items: data.items.map(withDisplayTitle),
  };
}

/**
 * One notice with its neighbours in the given filtered order. `live` skips
 * the cache (the popup, opened by a click); the server render of a deep link
 * uses the 5-minute cache.
 */
export async function fetchPublicNotice(
  slug: string,
  filters: PublicNoticeFilters,
  options: { live?: boolean; signal?: AbortSignal } = {},
): Promise<PublicNoticeDetail> {
  const notice = await apiRequest<PublicNoticeDetail>(
    `${PUBLIC_NOTICE_API.detail(slug)}?${detailQuery(filters)}`,
    options.live ? { ...UNCACHED, signal: options.signal } : CACHED,
  );
  return withDisplayTitle(notice);
}

/**
 * "New" = posted within the last NOTICE_NEW_DAYS days, counted in Kathmandu
 * calendar days (today and the 6 days before it).
 */
export function isNewNotice(postedAt: string | null, now: Date = new Date()): boolean {
  if (!postedAt) return false;
  const postedOn = kathmanduDateOf(postedAt);
  const today = todayInKathmandu(now);
  const firstNewDay = addDaysToIsoDate(today, -(NOTICE_NEW_DAYS - 1));
  return Boolean(postedOn && firstNewDay && postedOn >= firstNewDay && postedOn <= today);
}

/** Description used for metadata: the summary, or who released it and when. */
export function noticeDescription(notice: NoticeSummary): string {
  if (notice.summary?.trim()) return notice.summary.trim();
  const by = notice.authority ? ` by ${notice.authority.name}` : "";
  return `Released on ${formatAdDate(notice.releasedOn)}${by}`;
}

// File URLs. PDFs (Cloudinary raw) are served from this site under /files/,
// so the browser's download attribute works on them; images stay on
// Cloudinary and go through its delivery transformations.

/** Where to open a notice's file: the original, same-origin for PDFs. */
export function noticeFileUrl(media: Pick<NoticeMedia, "url">): string {
  return toPublicFileUrl(media.url);
}

/** A download link for the file: fl_attachment for Cloudinary images. */
export function noticeDownloadUrl(media: Pick<NoticeMedia, "url" | "mimeType">): string {
  return media.mimeType.startsWith("image/")
    ? cloudinaryAttachmentUrl(media.url)
    : toPublicFileUrl(media.url);
}

/** An image delivered at the given width (f_auto, q_auto) when on Cloudinary. */
export function noticeImageSrc(url: string, width: number): string {
  return optimizeCloudinaryUrl(url, width);
}
