"use client";

import { BookOpen, ClipboardCheck, GraduationCap, Trophy, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { portalText, type SupplementLocale } from "@/lib/supplements/copy";
import { portalRoute, type PortalArea } from "@/lib/supplements/portal";
import { PortalAppShell, type ShellItem } from "./PortalAppShell";

const reviewAreas = new Set<PortalArea>(["commission", "council", "administration"]);

export function SupplementShell({ area, locale, children }: { area: PortalArea | "publications"; locale: SupplementLocale; children: React.ReactNode }) {
  const t = useTranslations("PortalShell");
  const labels = portalText[locale];
  const upgrade=useTranslations("FacultyUpgrade");
  if (area === "registration") return children;
  const items: ShellItem[] = [
    { href: portalRoute("teacher"), label: upgrade("dossier"), icon: GraduationCap },
    { href: "/supplement-portal/publications", label: upgrade("publications"), icon: BookOpen },
    { href: "/faculty-ranking", label: t("publicRanking"), icon: Trophy },
    { href: area!=="publications"&&reviewAreas.has(area)?portalRoute(area):portalRoute("commission"),
      label: area==="council"||area==="administration" ? labels[area] : upgrade("review"), icon: ClipboardCheck },
    { href: portalRoute("accounting"), label: upgrade("staffAccounting"), icon: Wallet },
    { href: portalRoute("documents"), label: t("criteria"), icon: BookOpen },
    { href: portalRoute("demo"), label: t("practice"), icon: GraduationCap },

  ];
  return <PortalAppShell locale={locale} title={t("academic")} groups={[{ items }]}
    footer={<Link href={portalRoute()} className="px-3 py-2 text-sm font-semibold text-brand hover:underline">{t("portalOverview")}</Link>}>
    <div className="[--portal-sticky-offset:7.5rem] lg:[--portal-sticky-offset:4.5rem]">{children}</div>
  </PortalAppShell>;
}
