// ISR revalidation windows (seconds) for public pages fetched via the API.
// Admin mutations purge these pages on demand via revalidatePublicContent(), so
// this window is only the safety net for edits that bypass the admin UI (a
// direct DB change, a failed revalidate POST). It is deliberately long: at 60s
// every cached page re-hit the API and the database once a minute for content
// that changes a few times a week.
export const CONTENT_REVALIDATE_SECONDS = 3600; // post lists & article pages
// Category pages: 3600 s like the rest. A crawler can otherwise trigger a
// database query every 5 minutes, and the database (Neon) sleeps only after
// 5 idle minutes.
export const STATIC_PAGE_REVALIDATE_SECONDS = 3600; // about & category pages
// The sitemap walks EVERY published post, and crawlers request it far more often
// than the corpus changes — hence its own, much longer window.
export const SITEMAP_REVALIDATE_SECONDS = 3600;

// Pagination
export const POSTS_PER_PAGE = 9;
export const ADMIN_POSTS_PER_PAGE = 10;
export const ADMIN_SUBSCRIBERS_PER_PAGE = 20;
export const ADMIN_READERS_PER_PAGE = 20;
export const ADMIN_NOTICES_PER_PAGE = 10;
export const ADMIN_TRASH_PER_PAGE = 20;
// The admin post list endpoint only sorts by createdAt — fetch a larger pool
// and re-sort by updatedAt client-side, then trim to the display count.
export const ADMIN_DASHBOARD_ACTIVITY_FETCH_LIMIT = 20;
export const ADMIN_DASHBOARD_ACTIVITY_DISPLAY_LIMIT = 5;

// Search
export const SEARCH_DEBOUNCE_MS = 350;
// Below this length a search fires no request — a 1-character ILIKE scans every
// post and matches almost all of them. Mirrors the backend's 2-char minimum.
export const MIN_SEARCH_LENGTH = 2;
// The Featured Insights post picker searches on a slightly shorter delay than
// the list pages: it is a small dropdown the admin is actively typing into.
export const FEATURED_PICKER_DEBOUNCE_MS = 300;

// Home page Featured Insights — must mirror the backend's slot range (1-6).
export const FEATURED_SLOT_COUNT = 6;
// Desktop carousel timing.
export const FEATURED_CAROUSEL_INTERVAL_MS = 3500;
export const FEATURED_CAROUSEL_TRANSITION_MS = 800;

// Validation limits — must mirror the backend exactly
export const MAX_META_TITLE_LENGTH = 60;
export const MAX_META_DESCRIPTION_LENGTH = 160;
// Frontend-only soft cap; the backend accepts any excerpt length.
export const MAX_EXCERPT_LENGTH = 300;
// Full content PDF link — must mirror the backend validation limits.
export const MAX_PDF_URL_LENGTH = 2048;
export const MAX_PDF_LABEL_LENGTH = 255;
export const DEFAULT_PDF_LABEL = "Read the full content (PDF)";
export const MAX_CATEGORY_NAME_LENGTH = 100;
export const MAX_CATEGORY_DESCRIPTION_LENGTH = 500;
export const MAX_TAG_NAME_LENGTH = 100;
export const MAX_CONTACT_MESSAGE_LENGTH = 5000;
export const MAX_CONTACT_NAME_LENGTH = 100;
// Notices — must mirror backend/src/modules/notices/notice.dto.ts.
export const MAX_NOTICE_TITLE_LENGTH = 300;
export const MAX_NOTICE_SUMMARY_LENGTH = 500;
export const MAX_NOTICE_REFERENCE_NO_LENGTH = 100;
export const MAX_NOTICE_ATTACHMENTS = 5;
export const MAX_AUTHORITY_NAME_LENGTH = 150;
export const MAX_AUTHORITY_SHORT_NAME_LENGTH = 20;
// Display text only: the API enforces the real limit (409 PIN_LIMIT_REACHED).
export const NOTICE_PIN_LIMIT = 5;

// Media upload
export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const MAX_IMAGE_SIZE_MB = 5;
export const ALLOWED_DOCUMENT_TYPES = ["application/pdf"];
export const MAX_DOCUMENT_SIZE_MB = 20;

// Marks an ordered list imported from Word whose items already carry the label
// the source document renders ("(a)", "(iv)", "1)"). Lives here so both the
// import pipeline and the editor extension that preserves it can share it
// without either pulling in the other's dependencies.
export const WORD_NUMBERED_LIST_CLASS = "word-numbered";

// Preview tokens
export const PREVIEW_TOKEN_EXPIRY_MINUTES = 60;

// The wrapper around a locked post's preview and sign-in prompt. The Article
// structured data's hasPart.cssSelector points at it.
export const LOCKED_CONTENT_CLASS = "locked-content";

// Auth session — presence-only cookie checked by proxy.ts
export const SESSION_COOKIE_NAME = "ca_roshan_session";
export const SESSION_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // mirrors backend refresh token lifetime

// Public notices: list page size, and how long cached notice data is reused.
// Admin changes purge the "notices" tag at once; this window only bounds how
// late a time-based change shows: a scheduled notice going live, a pin ending
// or a notice reaching its archive date can appear up to an hour late (plus
// one visitor, who still gets the old page and triggers the refresh). Kept at
// an hour so crawlers cannot keep the database awake.
export const PUBLIC_NOTICES_PER_PAGE = 10;
export const NOTICES_REVALIDATE_SECONDS = 3600;
export const NOTICE_NEW_DAYS = 7;
