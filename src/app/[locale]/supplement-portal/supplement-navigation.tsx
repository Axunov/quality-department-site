"use client";

import { usePathname } from "@/i18n/routing";
import { portalAreas, portalRoute } from "@/lib/supplements/portal";

export function SupplementNavigation({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return path === "/supplement-portal/publications" || portalAreas.some(area => area !== "registration" && path === portalRoute(area)) ? null : children;
}
