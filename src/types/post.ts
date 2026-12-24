// Post API response shapes, mirroring backend/src/dto/post-response.dto.ts;
// update both when a response changes.
export type PostStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface TaxonomyResponse {
  id: string;
  name: string;
  slug: string;
}

export interface AuthorResponse {
  name: string;
  title: string | null;
  bio: string | null;
  avatarUrl: string | null;
}

export interface FeaturedImageResponse {
  id: string;
  url: string;
  fileName: string;
}

export interface PostSummaryResponse {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  status: PostStatus;
  featured: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  // Optional "Full content PDF" link. The backend returns these on every
  // summary payload, not just the detail one.
  pdfUrl: string | null;
  pdfLabel: string | null;
  featuredImage: FeaturedImageResponse | null;
  // Whether the featured image is rendered at the top of the detail page.
  showFeaturedImage: boolean;
  // Whether this post headlines the home page hero. At most one post has it.
  showInHero: boolean;
  // The home page Featured Insights slot (1-6) this post holds, or null.
  featuredPosition: number | null;
  // "Requires login": the public API returns a preview and readers sign in
  // with Google for the rest. Always false while reader login is off.
  requiresLogin: boolean;
  category: TaxonomyResponse | null;
  categories: TaxonomyResponse[];
  tags: TaxonomyResponse[];
  author: AuthorResponse | null;
  readingTime: number;
  viewCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PostDetailResponse extends PostSummaryResponse {
  content: string;
  // True when `content` is only the preview of a post that requires login.
  // Absent on responses built before reader login existed.
  locked?: boolean;
}

export interface PreviewTokenResponse {
  token: string;
  expiresAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

// Mirror of the backend chapter DTOs.

export interface ChapterSummary {
  id: string;
  title: string;
  order: number;
  /** One-line summary shown under the title in chapter listings. */
  excerpt: string | null;
}

// GET /v1/posts/:slug/chapters
export interface ChapterIndexResponse extends PostSummaryResponse {
  paginated: boolean;
  totalChapters: number;
  chapters: ChapterSummary[];
  content: string | null;
  // True when `content` is a locked short post's preview.
  locked?: boolean;
}

// GET /v1/posts/chapter-manifest — every published, paginated post's slug and
// chapter ids, in reading order. Build-time only: it exists so
// generateStaticParams can enumerate chapter URLs in one call.
export interface ChapterManifestEntry {
  slug: string;
  chapterIds: string[];
  // Locked post: only the first chapter is free, so only it is in the sitemap.
  requiresLogin?: boolean;
}

// GET /v1/posts/:slug/chapters/:chapterId
export interface ChapterDetailResponse extends PostSummaryResponse {
  totalChapters: number;
  chapter: {
    id: string;
    title: string;
    order: number;
    html: string;
    excerpt: string | null;
  };
  prev: ChapterSummary | null;
  next: ChapterSummary | null;
  // True when chapter.html was withheld because the post requires login.
  locked?: boolean;
}

// GET/PUT /v1/admin/featured-posts — always FEATURED_SLOT_COUNT entries, in
// position order, with `post: null` for an empty slot.
export interface FeaturedSlot {
  position: number;
  post: PostSummaryResponse | null;
}

export interface FeaturedSlotsResponse {
  slots: FeaturedSlot[];
}

export interface UpdateFeaturedSlotsPayload {
  slots: { position: number; postId: string | null }[];
}
