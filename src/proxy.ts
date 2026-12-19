import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/constants";

const ADMIN_PATH_PREFIX = "/admin";
const ADMIN_DEFAULT_PATH = "/admin/";
const LOGIN_PATH = "/login";

// Presence-only check by design: any truthy cookie value passes, valid or not.
// This is an edge-level UX gate that keeps signed-out visitors off /admin;
// real auth is enforced by the backend's JWT-verified tokens and by
// AdminGuard. Verifying a signed session JWT here (e.g. with `jose`) would
// add a second check without changing what the backend allows.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminRoute = pathname.startsWith(ADMIN_PATH_PREFIX);
  const isLoginRoute = pathname.startsWith(LOGIN_PATH);

  if (!isAdminRoute && !isLoginRoute) {
    return NextResponse.next();
  }

  const hasSession = request.cookies.has(SESSION_COOKIE_NAME);

  if (isAdminRoute && !hasSession) {
    return NextResponse.redirect(new URL(LOGIN_PATH, request.url));
  }

  if (isLoginRoute && hasSession) {
    return NextResponse.redirect(new URL(ADMIN_DEFAULT_PATH, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
