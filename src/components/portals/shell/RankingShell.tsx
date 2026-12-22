"use client";

import { GraduationCap, LayoutDashboard, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { PortalAppShell } from "./PortalAppShell";

export function RankingShell({ locale, supplementHref, children }: {
  locale: string; supplementHref: string; children: React.ReactNode;
}) {
  const t = useTranslations("PortalShell");
  return <PortalAppShell initiallyCollapsed locale={locale} supplementHref={supplementHref} title={t("ranking")} groups={[{ items: [
    { href: "/faculty-ranking/manage", label: t("manageRanking"), icon: LayoutDashboard },
    { href: "/faculty-ranking", label: t("publicRanking"), icon: Trophy },
    { href: supplementHref, label: t("academic"), icon: GraduationCap },
  ] }]}>
    {children}
  </PortalAppShell>;
}
