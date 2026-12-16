"use client";

import { BookOpen, ClipboardCheck, GraduationCap, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { portalText, type SupplementLocale } from "@/lib/supplements/copy";
import { portalRoute, type PortalArea } from "@/lib/supplements/portal";
import { PortalAppShell, type ShellItem } from "./PortalAppShell";

const reviewAreas = new Set<PortalArea>(["commission", "council", "administration"]);

export function SupplementShell({ area, locale, children }: { area: PortalArea; locale: SupplementLocale; children: React.ReactNode }) {
  const t = useTranslations("PortalShell");
  const labels = portalText[locale];
  if (area === "registration") return children;
  const items: ShellItem[] = [
    { href: portalRoute(area), label: labels[area], icon: reviewAreas.has(area) ? ClipboardCheck : GraduationCap },
    { href: portalRoute("documents"), label: t("criteria"), icon: BookOpen },
    { href: portalRoute("demo"), label: t("practice"), icon: GraduationCap },
    { href: "/faculty-ranking", label: t("ranking"), icon: Trophy },
  ];
  return <PortalAppShell locale={locale} title={t("academic")} groups={[{ items }]}
    footer={<Link href={portalRoute()} className="px-3 py-2 text-sm font-semibold text-brand hover:underline">{t("portalOverview")}</Link>}>
    <div className="[--portal-sticky-offset:7.5rem] lg:[--portal-sticky-offset:4.5rem]">{children}</div>
  </PortalAppShell>;
}
