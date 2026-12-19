// Cheap, local pre-check for /api/revalidate. It does NOT verify the signature
// (the frontend has no secret); it only rejects bearer values that cannot
// possibly be a live access token, so junk requests never cost a backend call.
// The backend's /auth/me stays the real verification.

const BASE64URL_SEGMENT = /^[A-Za-z0-9_-]+$/;

function decodeSegment(segment: string): unknown {
  const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, "base64").toString("utf8"));
}

/**
 * True when `token` is three base64url segments whose payload decodes to an
 * object with type "access" and an exp in the future.
 */
export function isPlausibleAccessToken(
  token: string,
  nowMs: number = Date.now(),
): boolean {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  if (!parts.every((part) => BASE64URL_SEGMENT.test(part))) return false;

  try {
    const payload = decodeSegment(parts[1]);
    if (!payload || typeof payload !== "object") return false;
    const { type, exp } = payload as { type?: unknown; exp?: unknown };
    return type === "access" && typeof exp === "number" && exp * 1000 > nowMs;
  } catch {
    return false;
  }
}
