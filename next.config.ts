import type { NextConfig } from "next";
import path from "path";
import { CLOUDINARY_ORIGIN, LOCAL_UPLOADS_NOTE, resolveFilesProxy } from "./src/lib/files-proxy";
import { UMAMI_HOST_URL, UMAMI_SCRIPT_ORIGIN, umamiWebsiteId } from "./src/lib/umami";
import { GSI_CLIENT_URL, GSI_ORIGIN_PATH, GSI_STYLE_URL } from "./src/lib/google-identity";

// ─── Helpers ──────────────────────────────────────────────────────────────────
// Safely extract the origin (protocol + hostname + port) from an arbitrary URL
// string so the build never crashes on a missing or malformed env variable.

/** Returns the URL origin (e.g. "http://localhost:4000") or null. */
function parseOrigin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

type RemotePattern = {
  protocol: "http" | "https";
  hostname: string;
  port?: string;
  pathname: string;
};

/** Converts an origin string to a Next.js remotePattern, or null on failure. */
function toRemotePattern(origin: string | null): RemotePattern | null {
  if (!origin) return null;
  try {
    const { protocol, hostname, port } = new URL(origin);
    const pattern: RemotePattern = {
      protocol: protocol.replace(":", "") as "http" | "https",
      hostname,
      pathname: "/uploads/**",
    };
    if (port) pattern.port = port;
    return pattern;
  } catch {
    return null;
  }
}

// ─── Environment ──────────────────────────────────────────────────────────────
// All runtime-dependent values are derived from env vars so the same build
// artifact works in every environment — only env var changes are needed.
const isProduction = process.env.NODE_ENV === "production";
const apiOrigin = parseOrigin(process.env.NEXT_PUBLIC_API_BASE_URL);

// Media is served from Cloudinary's CDN in production, so its host must be
// allowed by both the image optimizer and the CSP. Without this, every uploaded
// image renders as a broken <img> and the console fills with CSP violations.
// These stay allowed in local uploads mode too: they are harmless there, and a
// local database may still hold Cloudinary URLs.
const CLOUDINARY_HOSTNAME = new URL(CLOUDINARY_ORIGIN).hostname;

// Raw (non-image) assets — the article PDFs — are proxied through this site so
// their links carry the blog's own domain instead of res.cloudinary.com. The
// files stay on Cloudinary; only the URL the reader sees changes. The cloud is
// CLOUDINARY_CLOUD_NAME, the same variable and value as the backend's; it is
// read here at build time only and never reaches the browser. Unset locally
// means local uploads mode (no /files/ proxy); unset on Vercel throws. See
// src/lib/files-proxy.ts.
const filesProxy = resolveFilesProxy({
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
  VERCEL: process.env.VERCEL,
});
if (filesProxy.mode === "local") console.warn(LOCAL_UPLOADS_NOTE);

// ─── Remote image patterns ────────────────────────────────────────────────────
// Authorise Next.js image optimisation to proxy images from the API server
// and from Google (admin avatars may be served from Google accounts).
const remotePatterns: RemotePattern[] = [
  toRemotePattern(apiOrigin),
  {
    protocol: "https",
    hostname: CLOUDINARY_HOSTNAME,
    pathname: "/**",
  },
  {
    protocol: "https",
    hostname: "lh3.googleusercontent.com",
    pathname: "/**",
  },
].filter((p): p is RemotePattern => p !== null);

// ─── Security headers ─────────────────────────────────────────────────────────
// Applied to every route. CSP includes unsafe-eval in development so that
// Next.js hot-module replacement (which eval()s modules) continues to work.
// HSTS is omitted in development so local HTTP connections still work.
const imgSources = [
  "'self'",
  "data:",
  "blob:",
  "https://lh3.googleusercontent.com",
  CLOUDINARY_ORIGIN,
];
if (apiOrigin) imgSources.push(apiOrigin);

// A local backend on any port, for development only. These lists are built from
// NEXT_PUBLIC_API_BASE_URL when the config is evaluated, which for `next dev`
// happens once at server start — so flipping that variable between a local and a
// remote backend leaves the CSP pinned to the old origin until the dev server is
// restarted, and every API call is then blocked with an opaque "Something went
// wrong". Allowing localhost in development removes that trap. Production is
// unaffected and still allows only the configured API origin.
const LOCAL_DEV_ORIGINS = ["http://localhost:*", "http://127.0.0.1:*"];
if (!isProduction) imgSources.push(...LOCAL_DEV_ORIGINS);

const connectSources = ["'self'", CLOUDINARY_ORIGIN];
if (apiOrigin) connectSources.push(apiOrigin);
// Turbopack/HMR opens a dev websocket; allow it so dev doesn't log CSP
// violations. Not added in production (no HMR there).
if (!isProduction) connectSources.push("ws:", "wss:", ...LOCAL_DEV_ORIGINS);

// Umami Cloud analytics (src/components/site-analytics.tsx), only when a
// website ID is set: the tracker script's exact origin in script-src and the
// exact address it sends to in connect-src. Nothing else is loosened.
const scriptSources = isProduction
  ? ["'self'", "'unsafe-inline'"]
  : ["'self'", "'unsafe-eval'", "'unsafe-inline'"];
if (umamiWebsiteId(process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID)) {
  scriptSources.push(UMAMI_SCRIPT_ORIGIN);
  connectSources.push(UMAMI_HOST_URL);
}

// Reader login (FEATURE_FLAG_READER_LOGIN): Google Identity Services, exactly
// the four entries Google's setup guide lists and nothing wider. frame-src
// keeps 'self', which it inherited from default-src until now.
const readerLoginEnabled = process.env.FEATURE_FLAG_READER_LOGIN === "1";
const styleSources = ["'self'", "'unsafe-inline'"];
const frameSources = ["'self'"];
if (readerLoginEnabled) {
  scriptSources.push(GSI_CLIENT_URL);
  frameSources.push(GSI_ORIGIN_PATH);
  connectSources.push(GSI_ORIGIN_PATH);
  styleSources.push(GSI_STYLE_URL);
}

const csp = [
  "default-src 'self'",
  // 'unsafe-inline' is required in production too: the App Router bootstraps
  // every page through inline RSC-payload scripts, so `script-src 'self'`
  // alone blocks hydration entirely (pages freeze on their SSR output).
  // Dropping it would require per-request nonces via middleware, which forces
  // all pages — including the static/ISR public pages — to render dynamically.
  `script-src ${scriptSources.join(" ")}`,
  `style-src ${styleSources.join(" ")}`,
  "font-src 'self' data:",
  `img-src ${imgSources.join(" ")}`,
  `connect-src ${connectSources.join(" ")}`,
  // The notice PDF viewer runs pdf.js in a worker served from this site
  // (public/pdfjs/); blob: covers pdf.js creating a worker from a blob URL.
  "worker-src 'self' blob:",
  ...(readerLoginEnabled ? [`frame-src ${frameSources.join(" ")}`] : []),
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// Google's guide: when testing over http on localhost, Referrer-Policy must
// be no-referrer-when-downgrade for the sign-in button to work; elsewhere it
// recommends strict-origin-when-cross-origin, which production keeps.
const referrerPolicy =
  readerLoginEnabled && !isProduction
    ? "no-referrer-when-downgrade"
    : "strict-origin-when-cross-origin";

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: referrerPolicy },
  // Google's guide: with FedCM the browser draws the sign-in popup and no
  // header is needed; without it (older browsers), the popup needs
  // Cross-Origin-Opener-Policy: same-origin-allow-popups.
  ...(readerLoginEnabled
    ? [{ key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" }]
    : []),
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  ...(isProduction
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

// ─── Next.js config ───────────────────────────────────────────────────────────
const nextConfig: NextConfig = {
  reactStrictMode: true,

  // Stop `next dev` from creating/updating AGENTS.md (agent rules and upgrade
  // reminders) at the project root on every run.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  outputFileTracingRoot: process.cwd(),

  // The public notices page moved to /resource-materials. Old links, search
  // results and shared ?n=<slug> links keep working: the query string is
  // carried over by the redirect.
  async redirects() {
    return [{ source: "/notices", destination: "/resource-materials", permanent: true }];
  },

  // Feature flags inlined at build time so client components (e.g. the nav in
  // header.tsx) can read them. Default "0" (off) when the var is unset.
  env: {
    FEATURE_FLAG_CONTACT_PAGE: process.env.FEATURE_FLAG_CONTACT_PAGE ?? "0",
    FEATURE_FLAG_NOTICES: process.env.FEATURE_FLAG_NOTICES ?? "0",
    FEATURE_FLAG_READER_LOGIN: process.env.FEATURE_FLAG_READER_LOGIN ?? "0",
  },

  turbopack: {
    root: path.resolve(__dirname),
    // The notice PDF viewer (react-pdf) uses pdf.js's legacy build: the modern
    // build needs JavaScript features only the newest browsers have. The
    // worker in public/pdfjs/ is the legacy one too (copy-pdfjs-assets.mjs).
    resolveAlias: {
      "pdfjs-dist": "pdfjs-dist/legacy/build/pdf.mjs",
      "pdfjs-dist/web/pdf_viewer.mjs": "pdfjs-dist/legacy/web/pdf_viewer.mjs",
    },
  },

  images: {
    // In development Next.js cannot fetch localhost:* server-side (private IP
    // security block). Skip the optimizer so images load from the backend directly.
    // In production the optimizer runs normally via remotePatterns.
    unoptimized: !isProduction,
    remotePatterns,
    contentDispositionType: "inline" as const,
  },

  // With Cloudinary: serves /files/<version>/<folder>/<file>.pdf from its raw
  // delivery URL with no redirect, so the reader only ever sees this domain.
  // Next.js proxies rewrites whose destination is an absolute URL, which is
  // why this works both under `next dev` and on Vercel. In local uploads mode
  // there is no rewrite: files are served by the backend from /uploads.
  async rewrites() {
    return filesProxy.rewrites;
  },

  async headers() {
    return [
      // The hero photo is cached for one year and marked immutable, so browsers
      // and the CDN never revalidate it. Replacing it means using a new file
      // name (e.g. hero-v2.webp) and updating HERO_IMAGE in hero-section.tsx —
      // overwriting a file in place would keep serving the old copy. The
      // catch-all entry below still adds the security headers to these files.
      {
        source: "/hero/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
