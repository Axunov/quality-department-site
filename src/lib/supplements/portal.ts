import type { SupplementLocale } from "./copy";

export const portalAreas = ["registration", "teacher", "commission", "council", "accounting", "administration"] as const;
export type PortalArea = typeof portalAreas[number];

export const areaRole = {
  registration: "teacher",
  teacher: "teacher",
  commission: "expert",
  council: "council",
  accounting: "accountant",
  administration: "admin",
} as const;

export function supplementLocale(value: string): SupplementLocale {
  return value === "en" || value === "uz" ? value : "ru";
}

export function portalRoute(area?: PortalArea | "demo" | "documents") {
  return `/supplement-portal${area ? "/" + area : ""}`;
}

export function portalPath(locale: SupplementLocale, area?: Parameters<typeof portalRoute>[0]) {
  return `/${locale}${portalRoute(area)}`;
}
