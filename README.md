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

## Feature flags

Flags follow the `FEATURE_FLAG_*` convention: the string `"1"` turns a feature **on**; `"0"` or an unset variable turns it **off** (the default). Flags are read only through `src/config/features.ts` — never `process.env` directly in components.

| Flag | Default | Values | Effect |
| --- | --- | --- | --- |
| `FEATURE_FLAG_CONTACT_PAGE` | `0` (off) | `1` = on, `0`/unset = off | Shows the Contact nav link, renders `/contact` (otherwise 404), and lists `/contact` in the sitemap. |
| `FEATURE_FLAG_NOTICES` | `0` (off) | `1` = on, `0`/unset = off | Shows the Notices admin nav item and renders `/admin/notices`, `/admin/notices/new` and `/admin/notices/[id]/edit`; shows the public Notices nav link, `/notices` and the home "Latest Notices" strip, and lists `/notices` and each notice in the sitemap (otherwise all 404 or hidden). |

**Build-time (frontend).** The value is inlined at build via the `env` mapping in `next.config.ts`, so flipping the frontend half requires a **rebuild** (`npm run build`), not just a restart. The matching **backend** flag (`FEATURE_FLAG_CONTACT_PAGE`, which gates `POST /api/v1/contact`) is read at **runtime** and only needs a restart. Set both `.env` files to the same value. The same applies to `FEATURE_FLAG_NOTICES`: the backend flag mounts the `/api/v1/notices`, `/api/v1/notice-authorities` and admin notice routes, so turn both on together.

## Deployment

The site is deployed on Vercel. Set the same variables as in `.env.example` in the Vercel project, and use Node.js 22.x or 24.x (see Requirements).
