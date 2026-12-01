import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionJwt } from "@/modules/auth/jwt";

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  const authUrl = new URL("/auth", request.url);
  authUrl.searchParams.set("next", `${pathname}${search}`);

  if (!token) {
    return NextResponse.redirect(authUrl);
  }

  const payload = await verifySessionJwt(token);
  if (!payload) {
    const response = NextResponse.redirect(authUrl);
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  if (
    (pathname === "/admin" || pathname.startsWith("/admin/")) &&
    payload.role !== "ADMIN"
  ) {
    return NextResponse.redirect(authUrl);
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
