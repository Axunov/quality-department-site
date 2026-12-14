import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { accreditationEnabled, isAccreditationApi, isAccreditationPage } from "./lib/accreditation/availability";
import { routing } from "./i18n/routing";
import { updateSession } from "./lib/supabase/proxy";

const intlMiddleware = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  if (!accreditationEnabled) {
    const path = request.nextUrl.pathname;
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
  matcher: ["/api/accreditation/:path*", "/api/admin/accreditation/:path*", "/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
