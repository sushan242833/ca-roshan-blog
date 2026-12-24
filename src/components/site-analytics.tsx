"use client";

import Script from "next/script";
import { SITE_URL } from "@/config/site.config";
import { hasAdminSession } from "@/lib/admin-session";
import {
  UMAMI_BEFORE_SEND,
  UMAMI_HOST_URL,
  UMAMI_SCRIPT_URL,
  filterUmamiPayload,
  umamiDomains,
  umamiWebsiteId,
  type UmamiPayload,
} from "@/lib/umami";

// Umami Cloud page analytics for the public site. Rendered only by
// app/(public)/layout.tsx, so the admin CMS, login and unsubscribe pages never
// load it. No cookies, no identify(), no personal data.
//
// Umami's automatic tracking stays on: it records the first page and every
// client-side navigation (it hooks history.pushState), so nothing here sends
// page views by hand.

const domains = umamiDomains(SITE_URL);

export function umamiBeforeSend(
  _type: string,
  payload: UmamiPayload,
): UmamiPayload | false {
  return filterUmamiPayload(payload, {
    currentPath: window.location.pathname,
    siteHostnames: domains ?? [],
    isAdmin: hasAdminSession(),
  });
}

// Defined when this module first runs in the browser, which is before
// next/script injects the tracker (after hydration), so the hook is in place
// before the first event.
if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>)[UMAMI_BEFORE_SEND] =
    umamiBeforeSend;
}

export default function SiteAnalytics() {
  const websiteId = umamiWebsiteId();
  // Without data-domains Umami would count every host, preview deployments
  // and localhost included, so an unreadable SITE_URL turns analytics off.
  if (!websiteId || !domains) return null;

  return (
    <Script
      id="umami-analytics"
      src={UMAMI_SCRIPT_URL}
      strategy="afterInteractive"
      data-website-id={websiteId}
      data-host-url={UMAMI_HOST_URL}
      data-before-send={UMAMI_BEFORE_SEND}
      data-domains={domains.join(",")}
    />
  );
}
