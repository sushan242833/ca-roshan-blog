// Decides how /files/ links are served, from the build environment. Used by
// next.config.ts only; nothing in the browser needs the cloud name.
//
// - CLOUDINARY_CLOUD_NAME set: /files/:path* is proxied to that cloud's raw
//   delivery URL, so PDF links carry this site's domain.
// - Unset, not on Vercel: local uploads mode. The backend stores files on disk
//   and returns absolute /uploads/ URLs on the API origin, so no proxy is needed.
// - Unset on Vercel: a deploy without it would 404 every PDF link, so it throws.
//
// A blank value counts as unset, for both variables.

export const CLOUDINARY_ORIGIN = "https://res.cloudinary.com";

export const LOCAL_UPLOADS_NOTE =
  "CLOUDINARY_CLOUD_NAME not set: using local uploads mode, /files/ links are not proxied";

export const MISSING_ON_VERCEL_MESSAGE =
  "CLOUDINARY_CLOUD_NAME is not set. On Vercel it is required: set it in the " +
  "Vercel project's environment variables to the same value as the backend's " +
  "CLOUDINARY_CLOUD_NAME for that environment (staging and production may " +
  "differ). PDF links under /files/ are proxied to that Cloudinary cloud, and " +
  "would all return 404 without it.";

export interface FilesRewrite {
  source: string;
  destination: string;
}

export type FilesProxy =
  | { mode: "cloudinary"; cloudName: string; rewrites: FilesRewrite[] }
  | { mode: "local"; rewrites: FilesRewrite[] };

interface FilesProxyEnv {
  CLOUDINARY_CLOUD_NAME?: string;
  VERCEL?: string;
}

function present(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function resolveFilesProxy(env: FilesProxyEnv): FilesProxy {
  const cloudName = present(env.CLOUDINARY_CLOUD_NAME);
  if (cloudName) {
    return {
      mode: "cloudinary",
      cloudName,
      rewrites: [
        {
          source: "/files/:path*",
          destination: `${CLOUDINARY_ORIGIN}/${cloudName}/raw/upload/:path*`,
        },
      ],
    };
  }
  if (present(env.VERCEL)) {
    throw new Error(MISSING_ON_VERCEL_MESSAGE);
  }
  return { mode: "local", rewrites: [] };
}
