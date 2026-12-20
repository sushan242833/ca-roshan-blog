import type { MetadataRoute } from "next";
import { apiRequest } from "@/lib/api";
import { FEATURES } from "@/config/features";
import { SITE_URL } from "@/config/site.config";
import { SITEMAP_REVALIDATE_SECONDS } from "@/lib/constants";
import { NOTICES_PATH, noticeSharePath, PUBLIC_NOTICE_API } from "@/lib/notices";
import type { NoticeSummary, PublicNoticeListResponse } from "@/types/notice";
import type { PaginatedResponse, PostSummaryResponse } from "@/types/post";
import type { CategoryResponse } from "@/types/category";

const STATIC_PATHS = [
  "/",
  "/blogs",
  "/categories",
  "/about",
  ...(FEATURES.contactPage ? ["/contact"] : []),
  ...(FEATURES.notices ? [NOTICES_PATH] : []),
];
const SITEMAP_NOTICES_PAGE_SIZE = 50;
// 20 pages x 50 = 1,000 notices; a guard, not an expected size.
const SITEMAP_NOTICES_MAX_PAGES = 20;
const SITEMAP_POSTS_PAGE_SIZE = 100;

// Next statically PARSES route segment config exports at build time rather than
// evaluating them, so this must be a literal number — the imported
// SITEMAP_REVALIDATE_SECONDS would not be resolved. The constant is still used
// in the fetch() calls below; those run as ordinary code and only this
// top-level `export const` is restricted.
export const revalidate = 3600;

// GET /v1/posts only returns published posts; walk every page so the sitemap
// stays complete beyond the first page.
async function fetchAllPublishedPosts(): Promise<PostSummaryResponse[]> {
  const posts: PostSummaryResponse[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const data = await apiRequest<PaginatedResponse<PostSummaryResponse>>(
      `/v1/posts?page=${page}&limit=${SITEMAP_POSTS_PAGE_SIZE}`,
      { next: { revalidate: SITEMAP_REVALIDATE_SECONDS } },
    );
    posts.push(...data.items);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);

  return posts;
}

// Every visible notice: page 1 carries the pinned block as well.
async function fetchAllVisibleNotices(): Promise<NoticeSummary[]> {
  const notices: NoticeSummary[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const data = await apiRequest<PublicNoticeListResponse>(
      `${PUBLIC_NOTICE_API.list}?page=${page}&limit=${SITEMAP_NOTICES_PAGE_SIZE}`,
      { next: { revalidate: SITEMAP_REVALIDATE_SECONDS, tags: ["notices"] } },
    );
    notices.push(...data.pinned, ...data.items);
    totalPages = data.pagination.totalPages;
    page += 1;
  } while (page <= totalPages && page <= SITEMAP_NOTICES_MAX_PAGES);

  return notices;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: `${SITE_URL}${path}`,
  }));

  // Each backend fetch degrades independently: if the API is unreachable at
  // build/request time the sitemap still serves the static entries.
  try {
    const posts = await fetchAllPublishedPosts();
    entries.push(
      ...posts.map((post) => ({
        url: `${SITE_URL}/blogs/${post.slug}`,
        lastModified: new Date(post.updatedAt),
      })),
    );
  } catch (err) {
    console.error("Sitemap: failed to fetch posts:", err);
  }

  try {
    const categories = await apiRequest<CategoryResponse[]>(
      "/v1/categories",
      { next: { revalidate: SITEMAP_REVALIDATE_SECONDS } },
    );
    entries.push(
      ...categories.map((category) => ({
        url: `${SITE_URL}/categories/${category.slug}`,
      })),
    );
  } catch (err) {
    console.error("Sitemap: failed to fetch categories:", err);
  }

  if (FEATURES.notices) {
    try {
      const notices = await fetchAllVisibleNotices();
      entries.push(
        ...notices.map((notice) => ({
          url: `${SITE_URL}${noticeSharePath(notice.slug)}`,
          // The public API carries no updatedAt; postedAt is when it went live.
          ...(notice.postedAt ? { lastModified: new Date(notice.postedAt) } : {}),
        })),
      );
    } catch (err) {
      console.error("Sitemap: failed to fetch notices:", err);
    }
  }

  return entries;
}
