// Umami Cloud analytics: addresses and the privacy filter applied to every
// event before it leaves the browser. No imports, because next.config.ts reads
// the addresses below to build the Content Security Policy.
//
// Both addresses were checked against the live tracker script: it is served
// from cloud.umami.is and, with no data-host-url, posts to
// https://gateway.umami.is/api/send. data-host-url pins that address anyway,
// so a change to the script's default cannot silently send data somewhere the
// CSP does not allow.

export const UMAMI_SCRIPT_URL = "https://cloud.umami.is/script.js";
export const UMAMI_SCRIPT_ORIGIN = "https://cloud.umami.is";
export const UMAMI_HOST_URL = "https://gateway.umami.is";

// The window property data-before-send names. Umami looks it up on window
// each time it sends.
export const UMAMI_BEFORE_SEND = "caRoshanUmamiBeforeSend";

/** The website ID, or null when analytics is off (unset or blank). */
export function umamiWebsiteId(
  value: string | undefined = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID,
): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * The site's hostname with and without "www.", for data-domains. Umami counts
 * only on these hostnames, so localhost and Vercel preview deployments
 * (*.vercel.app) send nothing. Null when siteUrl does not parse.
 */
export function umamiDomains(siteUrl: string): string[] | null {
  let hostname: string;
  try {
    hostname = new URL(siteUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!hostname) return null;
  const bare = hostname.replace(/^www\./, "");
  return [bare, `www.${bare}`];
}

// The event payload fields this filter reads. Umami sends more (title,
// screen, language, ...), which pass through unchanged.
export interface UmamiPayload {
  url?: string;
  referrer?: string;
  [key: string]: unknown;
}

export interface UmamiFilterContext {
  /** location.pathname of the page sending the event. */
  currentPath: string;
  /** Hostnames that belong to this site, for reading absolute URLs. */
  siteHostnames: string[];
  /** Whether this browser is signed in to the admin CMS. */
  isAdmin: boolean;
}

const PREVIEW_PREFIX = "/blogs/preview/";

// The path of a URL on this site, or null for another site's URL. Umami sends
// same-origin URLs as a bare path ("/blogs/x?y") and others in full.
function sitePath(value: string, siteHostnames: string[]): string | null {
  if (value.startsWith("/") && !value.startsWith("//")) {
    return new URL(value, "https://site.invalid").pathname;
  }
  try {
    const url = new URL(value);
    return siteHostnames.includes(url.hostname.toLowerCase())
      ? url.pathname
      : null;
  } catch {
    return null;
  }
}

function isPreviewPath(path: string | null): boolean {
  return path !== null && path.startsWith(PREVIEW_PREFIX);
}

// Pages whose address carries a secret token: a draft preview link, and the
// one-click unsubscribe link from a newsletter email.
function carriesToken(path: string | null): boolean {
  return (
    isPreviewPath(path) ||
    path === "/unsubscribe" ||
    (path !== null && path.startsWith("/unsubscribe/"))
  );
}

/**
 * Umami's beforeSend hook, minus the browser lookups (see site-analytics.tsx).
 * Returns false to cancel the send, or the payload to send.
 *
 * - Cancels everything from a browser signed in to admin.
 * - Cancels everything on a draft preview page: its URL is a secret token.
 * - Clears the referrer when it is a preview or unsubscribe page on this site,
 *   since those addresses carry tokens too.
 */
export function filterUmamiPayload(
  payload: UmamiPayload,
  context: UmamiFilterContext,
): UmamiPayload | false {
  if (context.isAdmin) return false;
  if (isPreviewPath(context.currentPath)) return false;
  if (
    typeof payload.url === "string" &&
    isPreviewPath(sitePath(payload.url, context.siteHostnames))
  ) {
    return false;
  }

  if (
    typeof payload.referrer === "string" &&
    carriesToken(sitePath(payload.referrer, context.siteHostnames))
  ) {
    return { ...payload, referrer: "" };
  }

  return payload;
}
