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
  NoticeAuthority,
  NoticeDisplayStatus,
  NoticeFormat,
  NoticeMedia,
  NoticeSummary,
  PublicNoticeDetail,
  PublicNoticeListResponse,
} from "@/types/notice";

/** The public notices page. /notices redirects here (next.config.ts). */
export const NOTICES_PATH = "/resource-materials";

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
  return `${NOTICES_PATH}?n=${encodeURIComponent(slug)}`;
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

// The order the public list and the popup's previous/next always use. Sent
// explicitly rather than relying on the API's default.
const PUBLIC_NOTICE_SORT = "released_desc";

/**
 * What the public list asks the API for, read from the URL: the page, and the
 * issuing authority's slug ("" = every authority).
 */
export interface PublicNoticeFilters {
  page: number;
  authority: string;
}

export const EMPTY_PUBLIC_NOTICE_FILTERS: PublicNoticeFilters = { page: 1, authority: "" };

// An authority slug as the API makes them; anything else is ignored rather
// than sent on.
const AUTHORITY_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type ParamSource =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

function readParam(source: ParamSource, key: string): string {
  const value = source instanceof URLSearchParams ? source.get(key) : source[key];
  const first = Array.isArray(value) ? value[0] : value;
  return (first ?? "").trim();
}

/**
 * Reads ?page and ?authority. Other filter parameters from older links
 * (search, format, sort) are ignored: the page has no controls for them.
 */
export function readPublicNoticeFilters(source: ParamSource): PublicNoticeFilters {
  const authority = readParam(source, "authority").toLowerCase();
  return {
    page: Math.max(1, parseInt(readParam(source, "page") || "1", 10) || 1),
    authority: AUTHORITY_SLUG.test(authority) ? authority : "",
  };
}

/** The notices-page link for one authority's notices ("" = all), on page 1. */
export function noticesFilterPath(authority: string): string {
  return authority ? `${NOTICES_PATH}?authority=${encodeURIComponent(authority)}` : NOTICES_PATH;
}

/** The public link that opens a notice, as an absolute URL for sharing. */
export function noticeShareUrl(siteUrl: string, slug: string): string {
  return `${siteUrl.replace(/\/+$/, "")}${noticeSharePath(slug)}`;
}

function listQuery(filters: PublicNoticeFilters, limit: number): string {
  const params = new URLSearchParams({
    sort: PUBLIC_NOTICE_SORT,
    page: String(filters.page),
    limit: String(limit),
  });
  if (filters.authority) params.set("authority", filters.authority);
  return params.toString();
}

/**
 * Previous/next walk the whole list in the same order, whatever the page,
 * staying within the authority filter when there is one.
 */
function detailQuery(authority: string): string {
  const params = new URLSearchParams({ sort: PUBLIC_NOTICE_SORT });
  if (authority) params.set("authority", authority);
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
 * Server fetch of one page of the public list. Reused for 5 minutes and purged
 * at once by the admin's "notices" revalidation.
 */
export async function fetchPublicNotices(
  filters: PublicNoticeFilters,
  limit: number = PUBLIC_NOTICES_PER_PAGE,
): Promise<PublicNoticeListResponse> {
  const data = await apiRequest<PublicNoticeListResponse>(
    `${PUBLIC_NOTICE_API.list}?${listQuery(filters, limit)}`,
    CACHED,
  );
  return {
    ...data,
    pinned: data.pinned.map(withDisplayTitle),
    items: data.items.map(withDisplayTitle),
  };
}

/**
 * One notice with its previous/next neighbours in list order. `live` skips
 * the cache (the popup, opened by a click); the server render of a deep link
 * uses the 5-minute cache.
 */
export async function fetchPublicNotice(
  slug: string,
  options: { live?: boolean; signal?: AbortSignal; authority?: string } = {},
): Promise<PublicNoticeDetail> {
  const notice = await apiRequest<PublicNoticeDetail>(
    `${PUBLIC_NOTICE_API.detail(slug)}?${detailQuery(options.authority ?? "")}`,
    options.live ? { ...UNCACHED, signal: options.signal } : CACHED,
  );
  return withDisplayTitle(notice);
}

/**
 * The authorities that have at least one public notice, for the filter on
 * the public page (an authority with nothing to show gets no chip). Cached like the
 * list, and purged with it by the admin's "notices" revalidation.
 */
export async function fetchPublicNoticeAuthorities(): Promise<NoticeAuthority[]> {
  return apiRequest<NoticeAuthority[]>(`${NOTICE_API.authorities}?hasNotices=true`, CACHED);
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
