import { SESSION_COOKIE_NAME } from "@/lib/constants";

// True when this browser is signed in to the admin CMS. Presence-only, the
// same check proxy.ts makes: the cookie is a UX marker set by auth-store.ts,
// not a credential. Used to keep the owner's own reading out of the view
// counter and the analytics. False on the server and wherever cookies cannot
// be read.
export function hasAdminSession(): boolean {
  if (typeof document === "undefined") return false;
  try {
    return document.cookie
      .split(";")
      .some((pair) => pair.trim().startsWith(`${SESSION_COOKIE_NAME}=`));
  } catch {
    return false;
  }
}
