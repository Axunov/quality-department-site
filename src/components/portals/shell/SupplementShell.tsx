"use client";

import { BookOpen, ClipboardCheck, GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { portalText, type SupplementLocale } from "@/lib/supplements/copy";
import { portalRoute, type PortalArea } from "@/lib/supplements/portal";
import { PortalAppShell, type ShellItem } from "./PortalAppShell";

export function SupplementShell({ area, locale, children }: { area: PortalArea; locale: SupplementLocale; children: React.ReactNode }) {
  const t = useTranslations("PortalShell");
  const labels = portalText[locale];
  if (area === "registration") return children;
  const items: ShellItem[] = [
    area === "administration"
      ? { href: portalRoute("administration"), label: labels.administration, icon: ClipboardCheck }
      : { href: portalRoute("teacher"), label: labels.teacher, icon: GraduationCap },
    { href: portalRoute("documents"), label: t("criteria"), icon: BookOpen },
  ];
  return <PortalAppShell locale={locale} title={labels.portal} groups={[{ items }]}
    footer={<Link href={portalRoute()} className="px-3 py-2 text-sm font-semibold text-brand hover:underline">{t("portalOverview")}</Link>}>
    <div className="[--portal-sticky-offset:7.5rem] lg:[--portal-sticky-offset:4.5rem]">{children}</div>
  </PortalAppShell>;
}
