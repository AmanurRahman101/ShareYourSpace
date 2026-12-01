import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionJwt } from "@/modules/auth/jwt";

function redirectNoStore(url: URL, clearCookie = false) {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "no-store, must-revalidate");
  if (clearCookie) {
    response.cookies.delete(SESSION_COOKIE);
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  const authUrl = new URL("/auth", request.url);
  authUrl.searchParams.set("next", `${pathname}${search}`);

  if (!token) {
    return redirectNoStore(authUrl);
  }

  const payload = await verifySessionJwt(token);
  if (!payload) {
    return redirectNoStore(authUrl, true);
  }

  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    payload.role !== "ADMIN"
  ) {
    return redirectNoStore(authUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/dashboard",
    "/dashboard/:path*",
    "/deals/:path*",
    "/profile",
    "/profile/:path*",
    "/onboarding",
    "/onboarding/:path*",
  ],
};
