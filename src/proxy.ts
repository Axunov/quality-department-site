import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { accreditationEnabled, isAccreditationApi, isAccreditationPage } from "./lib/accreditation/availability";
import { routing } from "./i18n/routing";
import { updateSession } from "./lib/supabase/proxy";

const intlMiddleware = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isApi = path === "/api" || path.startsWith("/api/");
  // Browser-based CSRF defense. Route and database authorization remain mandatory.
  if (isApi && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (request.headers.get("sec-fetch-site") === "cross-site" ||
        (origin !== null && origin !== request.nextUrl.origin && request.headers.get("sec-fetch-site") !== "same-origin")) {
      return NextResponse.json({ error: "forbidden_origin" }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
  }
  if (!accreditationEnabled) {
    const headers = { "Cache-Control": "no-store" };
    if (isAccreditationApi(path)) {
      return NextResponse.json({ error: "accreditation_paused" }, { status: 503, headers });
    }
    if (isAccreditationPage(path)) {
      const locale = path.match(/^\/(ru|uz|en)(?:\/|$)/)?.[1] ?? "ru";
      const target = request.nextUrl.clone();
      target.pathname = `/${locale}/accreditation-status`;
      target.search = "";
      return NextResponse.redirect(target, { status: 307, headers });
    }
  }

  // API routes must not be locale-rewritten. They enforce their own authorization.
  if (isApi) return NextResponse.next();

  const authResponse = await updateSession(request);

  if (authResponse.headers.has("location")) {
    return authResponse;
  }

  const intlResponse = intlMiddleware(request);

  authResponse.cookies.getAll().forEach((cookie) => {
    intlResponse.cookies.set(cookie);
  });

  return intlResponse;
}

export const config = {
  matcher: ["/api/:path*", "/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
