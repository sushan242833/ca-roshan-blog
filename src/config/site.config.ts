import { FEATURES } from "@/config/features";

export interface NavLink {
  label: string;
  href: string;
}

/** A header entry that opens a dropdown of links instead of navigating. */
export interface NavGroup {
  label: string;
  children: NavLink[];
}

export type NavItem = NavLink | NavGroup;

export function isNavGroup(item: NavItem): item is NavGroup {
  return "children" in item;
}

export const SITE_NAME = "CA Roshan";
export const SITE_TAGLINE = "Clear thinking on tax, finance, and policy";
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const CONTACT_EMAIL = "caroshanpoudel@outlook.com";
export const LINKEDIN_URL =
  "https://www.linkedin.com/in/ca-roshan-poudel-485514308/";
export const FACEBOOK_URL = "https://www.facebook.com/roshan.poudel.1610092";
export const WHATSAPP_URL = "https://wa.me/9779841339119";

function resolveApiBaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (value) {
    return value;
  }

  // A missing value doesn't just break API calls — next.config.ts derives the
  // CSP connect-src and image remotePatterns from this same variable, so an
  // unset value also silently narrows the CSP. Fail loudly in production
  // instead of degrading into hard-to-diagnose same-origin request failures.
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "NEXT_PUBLIC_API_BASE_URL is not set. It is required in production: " +
        "API requests fall back to failing same-origin calls, and " +
        "next.config.ts also derives the CSP connect-src and image " +
        "remotePatterns from it, so a missing value silently narrows the CSP.",
    );
  }

  // Development keeps the same-origin ("") fallback.
  return "";
}

export const API_BASE_URL = resolveApiBaseUrl();

// A nav link may be gated behind a feature flag. Gated links are filtered out of
// the exported NAV_ITEMS when their flag is off, so header.tsx needs no changes.
type GatedNavLink = NavLink & { feature?: keyof typeof FEATURES };
type GatedNavItem = GatedNavLink | { label: string; children: GatedNavLink[] };

const ALL_NAV_ITEMS: GatedNavItem[] = [
  { label: "Home", href: "/" },
  { label: "Blogs", href: "/blogs" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact", feature: "contactPage" },
  {
    label: "Resources",
    children: [
      { label: "Resource Materials", href: "/resource-materials", feature: "notices" },
      { label: "Categories", href: "/categories" },
    ],
  },
];

function visibleLinks(links: GatedNavLink[]): NavLink[] {
  return links
    .filter((link) => !link.feature || FEATURES[link.feature])
    .map(({ label, href }) => ({ label, href }));
}

// A group left with a single link (e.g. Notices flagged off) shows as that
// plain link rather than a one-item dropdown; an empty group is dropped.
export const NAV_ITEMS: NavItem[] = ALL_NAV_ITEMS.flatMap((item): NavItem[] => {
  if (!("children" in item)) return visibleLinks([item]);
  const children = visibleLinks(item.children);
  if (children.length <= 1) return children;
  return [{ label: item.label, children }];
});
