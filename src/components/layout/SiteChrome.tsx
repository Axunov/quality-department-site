"use client";

import { usePathname } from "@/i18n/routing";
import { Header } from "./Header";
import { Footer } from "./Footer";

export default function SiteChrome({ children, supplementHref }: { children: React.ReactNode; supplementHref: string }) {
  const pathname = usePathname();

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header supplementHref={supplementHref} />
      <div id="main-content" className={`flex-1 ${pathname.startsWith("/surveys/") || pathname === "/appeals" ? "service-form-page" : ""}`}>{children}</div>
      <Footer />
    </div>
  );
}
