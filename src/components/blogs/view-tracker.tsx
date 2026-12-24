"use client";

import { useEffect } from "react";
import { API_BASE_URL } from "@/config/site.config";
import { hasAdminSession } from "@/lib/admin-session";

// Counts one reader per visit to a post. The article pages are ISR-cached, so
// the backend cannot count readers from its GET handlers; the browser tells it
// instead, with POST /v1/posts/:slug/view.
//
// One visit is one view. Every page of a post (the landing page and each
// chapter) refreshes a per-post timestamp, and a view is sent only when no page
// of that post was opened in the last VISIT_GAP_MS. Reading five chapters in a
// row is one view; coming back the next day is another.
//
// Rendered by the public /blogs/[slug] and /blogs/[slug]/[chapter] pages only,
// never inside ArticleView, ChapterHub or ChapterView: draft previews render
// those too, and a preview is not a reader.

export const VISIT_GAP_MS = 30 * 60 * 1000;
export const VIEW_STORAGE_PREFIX = "ca_roshan_viewed:";

// Mirrors localStorage for this page session, so a browser that blocks storage
// still counts once per visit while it stays on the site, and StrictMode's
// second effect run sees the first run's timestamp either way.
const lastSeen = new Map<string, number>();

function storageKey(slug: string): string {
  return `${VIEW_STORAGE_PREFIX}${slug}`;
}

function readLastSeen(slug: string): number | null {
  let stored: number | null = null;
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    const parsed = raw === null ? NaN : Number(raw);
    if (Number.isFinite(parsed)) stored = parsed;
  } catch {
    // Storage blocked (privacy mode, disabled cookies): use memory alone.
  }
  const remembered = lastSeen.get(slug) ?? null;
  if (stored === null) return remembered;
  if (remembered === null) return stored;
  return Math.max(stored, remembered);
}

function writeLastSeen(slug: string, at: number): void {
  lastSeen.set(slug, at);
  try {
    window.localStorage.setItem(storageKey(slug), String(at));
  } catch {
    // Storage blocked: memory still holds it.
  }
}

function forgetLastSeen(slug: string): void {
  lastSeen.delete(slug);
  try {
    window.localStorage.removeItem(storageKey(slug));
  } catch {
    // Storage blocked: nothing stored to remove.
  }
}

function viewUrl(slug: string): string {
  return `${API_BASE_URL}/v1/posts/${encodeURIComponent(slug)}/view`;
}

export default function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    if (hasAdminSession()) return;

    const now = Date.now();
    const previous = readLastSeen(slug);
    // Written before sending, and on every page whether or not it sends, so
    // the gap is measured from the last page of the post the reader opened.
    writeLastSeen(slug, now);
    if (previous !== null && now - previous < VISIT_GAP_MS) return;

    // A simple CORS request: no body, no custom headers, no cookies, so the
    // browser sends no preflight. keepalive lets it finish if the reader
    // leaves the page straight away.
    fetch(viewUrl(slug), {
      method: "POST",
      credentials: "omit",
      keepalive: true,
    })
      .then((response) => {
        if (!response.ok) forgetLastSeen(slug);
      })
      .catch(() => {
        // Not counted: forget the visit so the next page of the post retries.
        // Silent by design; a failed count must never reach the reader.
        forgetLastSeen(slug);
      });
  }, [slug]);

  return null;
}
