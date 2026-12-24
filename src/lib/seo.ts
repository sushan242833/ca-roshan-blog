import { SITE_NAME, SITE_TAGLINE } from "@/config/site.config";

// Served by src/app/opengraph-image.tsx. Next attaches that file's image only at
// the root segment: a page that sets its own `openGraph` replaces the whole
// object, image included. Pages that set `openGraph` therefore use this as the
// fallback when they have no image of their own, so a shared link never
// previews as a bare URL.
export const DEFAULT_OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} — ${SITE_TAGLINE}`,
};

// The page-level `openGraph` replaces the root layout's, so fields every page
// should carry (siteName) are spread in from here.
export const OG_BASE = {
  siteName: SITE_NAME,
  locale: "en_US",
} as const;
