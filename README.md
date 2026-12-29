The public site and admin CMS for the Editorial Blog, built with Next.js (App Router). It talks to the Express API in `../backend`.

## Requirements

- **Node.js 22.13 or later** (22.x from 22.13, or 24.x). `pdfjs-dist` 6.5.438, the PDF renderer that `react-pdf` 11.1.0 pins exactly, declares `"engines": { "node": ">=22.13.0 || >=24" }`. Set the Vercel project's Node.js version to 22.x or 24.x; local development uses 24.x.
- **pdf.js runtime files.** `scripts/copy-pdfjs-assets.mjs` copies the pdf.js worker, cMaps, standard fonts, ICC profiles and wasm decoders from `node_modules/pdfjs-dist` into `public/pdfjs/`, so the Notices PDF viewer loads them from this site. It runs on `postinstall`, `predev` and `prebuild`; `public/pdfjs/` is git-ignored. The app uses pdf.js's legacy build (aliased in `next.config.ts`), which supports Chrome 125+, Safari 18+, Firefox ESR and Chromium Edge. Older browsers get the "Open full PDF" / "Download PDF" fallback.

## Getting started

```bash
cp .env.example .env   # then set NEXT_PUBLIC_API_BASE_URL to the running backend
npm install
npm run dev            # http://localhost:3000
```

Public pages live under `src/app/(public)/` and the admin CMS under `src/app/(admin)/admin/`. The site self-hosts its fonts (Playfair Display and Inter, in `src/app/fonts/`) through `next/font/local`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server (Turbopack). |
| `npm run lint` | ESLint. |
| `npm test` | Vitest, once. `npm run test:watch` re-runs on change. |
| `npm run build` | Production build. `npm start` serves it. |

## Environment variables

Copy `.env.example` to `.env` and fill it in. All of these are read at build time, so changing one needs a rebuild.

| Variable | Required | What it is |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Yes | Base URL of the backend API, e.g. `http://localhost:4000/api`. |
| `NEXT_PUBLIC_SITE_URL` | Yes | Public origin of this site, no trailing slash. Used for the sitemap, robots and canonical/OG URLs. |
| `CLOUDINARY_CLOUD_NAME` | On Vercel: yes. Locally: optional | The Cloudinary cloud the backend uploads to. Same name and value as the backend's `CLOUDINARY_CLOUD_NAME` for the same environment (staging and production may differ). When set, PDFs are linked as `/files/…` on this site and proxied to `res.cloudinary.com/<cloud>/raw/upload/…`; a wrong value makes every PDF link return 404. When unset locally, the app runs in local uploads mode: no `/files/` proxy, files come from the backend's `/uploads`, and dev/build print a note saying so. When unset on Vercel, the build fails. Read only by `next.config.ts` (via `src/lib/files-proxy.ts`) and never exposed to the browser. Never add `CLOUDINARY_API_KEY` or `CLOUDINARY_API_SECRET` to the frontend. |
| `NEXT_PUBLIC_UMAMI_WEBSITE_ID` | No | Umami Cloud website ID. When set, the public pages load the Umami tracker and the CSP allows exactly `https://cloud.umami.is` (script) and `https://gateway.umami.is` (data). When unset or blank, no tracker is rendered and the CSP is unchanged. Set it in the Vercel production environment only. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | With reader login: yes | OAuth 2.0 Web client ID for the "Continue with Google" button; the same value as the backend's `GOOGLE_CLIENT_ID`. Add the site's origin to Authorized JavaScript origins in Google Cloud Console (for local work, both `http://localhost` and `http://localhost:3000`). Without it the sign-in box says sign-in is unavailable. |

## Analytics and the view counter

**Umami Cloud** (`src/components/site-analytics.tsx`, rendered only by `src/app/(public)/layout.tsx`). Admin, login and unsubscribe pages are outside that layout and never load it. The script comes from `https://cloud.umami.is/script.js` through `next/script`, with no npm package. Umami sets no cookies, so there is no consent banner.

- `data-host-url` is pinned to `https://gateway.umami.is`, the address the CSP allows. Both addresses were checked against the live tracker script; if Umami ever moves them, update `src/lib/umami.ts`.
- `data-domains` is the `NEXT_PUBLIC_SITE_URL` hostname with and without `www.`, so localhost and Vercel preview deployments (`*.vercel.app`) send nothing.
- Umami's automatic page tracking stays on and already records client-side navigation. Nothing sends page views by hand, and nothing calls `umami.identify()` or sends personal data.
- `data-before-send` names a function on `window` (`filterUmamiPayload` in `src/lib/umami.ts`) that cancels every event on `/blogs/preview/...` pages (the URL holds a secret token) and from browsers signed in to admin, and clears the referrer when it is a `/blogs/preview/...` or `/unsubscribe` address on this site.

**View counter** (`src/components/blogs/view-tracker.tsx`). The article pages are ISR-cached, so the backend counts no views on `GET`. Instead, the public `/blogs/[slug]` and `/blogs/[slug]/[chapter]` pages render `<ViewTracker slug>`, which sends `POST /v1/posts/:slug/view` with plain `fetch` (`credentials: "omit"`, `keepalive`, no body or custom headers, so no CORS preflight).

- One visit is one view. A per-post timestamp in `localStorage` is refreshed on every page of the post, and a view is sent only after 30 minutes with no page of that post opened. Reading several chapters counts once.
- The timestamp is written before sending and removed if the request fails, so the next page retries. If storage is blocked, it still counts, once per page session.
- Browsers signed in to admin (the `ca_roshan_session` cookie, checked by `src/lib/admin-session.ts`) are not counted.
- It is deliberately not inside `ArticleView`, `ChapterHub` or `ChapterView`, which draft previews also render.

## Reader login

Behind `FEATURE_FLAG_READER_LOGIN` (both apps). Posts the admin marks **Requires login** show a preview, and visitors continue with Google to read the rest.

- **The lock is the backend's.** Public article pages stay statically generated, and the backend's public API only ever returns the preview (at most 50 words), or for a long guide the contents page and the first chapter. So the full text is never in the page source or the Vercel cache. Locked chapter pages are `noindex` and left out of the sitemap, and the Article structured data carries `isAccessibleForFree: false` with a `hasPart` pointing at `.locked-content`.
- **Sign-in.** `src/components/reader/reader-login-prompt.tsx` loads `https://accounts.google.com/gsi/client` only on pages that show the prompt and renders Google's own button with a JavaScript callback. The ID token goes to `POST /v1/reader/login`, which returns an opaque session token. Next to the button the reader is told that we store their name, email and which locked posts they read, with a link to `/privacy` (that page comes in a later step). The newsletter box is separate and unticked.
- **In-app browsers.** Google blocks sign-in inside the Facebook, Messenger, Instagram and LinkedIn browsers, so there the prompt says "Open this page in Chrome or Safari to sign in" with a copy-link button instead.
- **After sign-in.** `src/components/reader/locked-content.tsx` fetches the full post or chapter from the backend's reader routes and renders it with the same pipeline as `ArticleView`/`ChapterView` (`src/lib/article-html.ts`), loaded with `import()` only then.
- **Session.** Kept in `localStorage` (`src/lib/reader-session.ts`), sent as a Bearer header, never a cookie. Any 401 clears it and shows the prompt again. `/account` (noindex) shows the name and email, with Sign out and Delete my account; a newsletter subscription is kept. A small account link appears in the header only while signed in.
- **Headers (flag on only).** The CSP gains exactly `https://accounts.google.com/gsi/client` (script-src), `https://accounts.google.com/gsi/` (frame-src, connect-src) and `https://accounts.google.com/gsi/style` (style-src). Following Google's setup guide, every page sends `Cross-Origin-Opener-Policy: same-origin-allow-popups` (needed by the button's popup sign-in; the button does not use FedCM, whose token step can fail silently), and in development only `Referrer-Policy` is `no-referrer-when-downgrade` so the button works on `http://localhost`. Production keeps `strict-origin-when-cross-origin`.
- **Admin readers page.** `/admin/readers` and its sidebar link exist only with the flag on (`src/app/(admin)/admin/readers/`, `src/components/admin/readers/`). Two tabs: **Readers** (search, sort, summary numbers, click a reader for the posts they read, delete with confirmation; a newsletter subscription is kept) and **By post** (locked posts with readers and reads; click one for who read it). **Export CSV** downloads through the store's `authedDownload`, with the token in the Authorization header, never the URL. The file is named in the page as `readers-YYYY-MM-DD.csv` with the Nepal date, because the API is on another origin and its `Content-Disposition` header is not readable. A failed export shows an error and saves nothing. The page notes that signing in is not agreement to receive marketing email. In the post editor, ticking "Requires login" shows a note that the title, excerpt and featured image stay public.
- No reader name or email is ever sent to Umami.

## Feature flags

Flags follow the `FEATURE_FLAG_*` convention: the string `"1"` turns a feature **on**; `"0"` or an unset variable turns it **off** (the default). Flags are read only through `src/config/features.ts` — never `process.env` directly in components.

| Flag | Default | Values | Effect |
| --- | --- | --- | --- |
| `FEATURE_FLAG_CONTACT_PAGE` | `0` (off) | `1` = on, `0`/unset = off | Shows the Contact nav link, renders `/contact` (otherwise 404), and lists `/contact` in the sitemap. |
| `FEATURE_FLAG_NOTICES` | `0` (off) | `1` = on, `0`/unset = off | Shows the Notices admin nav item and renders `/admin/notices`, `/admin/notices/new` and `/admin/notices/[id]/edit`; shows the public Notices nav link, `/notices` and the home "Latest Notices" strip, and lists `/notices` and each notice in the sitemap (otherwise all 404 or hidden). |
| `FEATURE_FLAG_READER_LOGIN` | `0` (off) | `1` = on, `0`/unset = off | Shows the "Requires login" switch in the post editor, the `/account` page and the header account link, and adds Google Identity Services to the CSP. Turn the backend flag on at the same time: the backend decides which posts are locked. |

**Build-time (frontend).** The value is inlined at build via the `env` mapping in `next.config.ts`, so flipping the frontend half requires a **rebuild** (`npm run build`), not just a restart. The matching **backend** flag (`FEATURE_FLAG_CONTACT_PAGE`, which gates `POST /api/v1/contact`) is read at **runtime** and only needs a restart. Set both `.env` files to the same value. The same applies to `FEATURE_FLAG_NOTICES`: the backend flag mounts the `/api/v1/notices`, `/api/v1/notice-authorities` and admin notice routes, so turn both on together.

## Deployment

The site is deployed on Vercel. Set the same variables as in `.env.example` in the Vercel project, and use Node.js 22.x or 24.x (see Requirements).
