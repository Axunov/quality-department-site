"use client";

import { usePathname } from "@/i18n/routing";
import { accreditationEnabled } from "@/lib/accreditation/availability";
import { portalAreas } from "@/lib/supplements/portal";
import { PortalDestinationContext } from "./portal-destination-context";
import { Header } from "./Header";
import { Footer } from "./Footer";

function isAccreditationWorkspace(path: string) {
  return /^\/accreditation\/(?:director|cabinet|complex|special)(?:\/|$)/.test(path);
}

export default function SiteChrome({ children, supplementHref }: { children: React.ReactNode; supplementHref: string }) {
  const pathname = usePathname();

  const accreditationWorkspace = isAccreditationWorkspace(pathname);
  const workspace = pathname === "/admin" || pathname.startsWith("/admin/") ||
    pathname === "/teacher" || pathname === "/faculty-ranking/manage" ||
    (pathname === "/student" || (pathname.startsWith("/student/") && pathname !== "/student/login")) ||
    pathname === "/supplement-portal/publications" ||
    portalAreas.some(area => area !== "registration" && pathname === `/supplement-portal/${area}`) ||
    (accreditationEnabled && accreditationWorkspace);
  if (workspace) {
    return <PortalDestinationContext value={supplementHref}>{children}</PortalDestinationContext>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header supplementHref={supplementHref} />
      <div className={`flex-1 ${pathname.startsWith("/surveys/") || pathname === "/appeals" ? "service-form-page" : ""}`}>{children}</div>
      <Footer />
    </div>
  );
}
