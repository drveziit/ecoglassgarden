import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Edge guard for /admin/dashboard/* — actual authorization is STILL verified independently
// on the server in layouts and every /api/admin/* route handler (TDD §4.2 & §6.3).
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/admin/dashboard")) {
    const hasLocalCookie = Boolean(request.cookies.get("ecoglass_admin_session")?.value);
    const hasSupabaseCookie = request.cookies
      .getAll()
      .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));

    if (!hasLocalCookie && !hasSupabaseCookie) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/dashboard/:path*"],
};
