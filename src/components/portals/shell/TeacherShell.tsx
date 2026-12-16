"use client";

import { ClipboardCheck, GraduationCap, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { PortalAppShell } from "./PortalAppShell";

export function TeacherShell({ locale, supplementHref, children }: {
  locale: string; supplementHref:string; children: React.ReactNode;
}) {
  const t = useTranslations("PortalShell");
  return <PortalAppShell locale={locale} supplementHref={supplementHref} title={t("teacher")} groups={[{ items: [
    { href: "/teacher", label: t("hemis"), icon: ClipboardCheck },
    { href: supplementHref, label: t("academic"), icon: GraduationCap },
    { href: "/faculty-ranking", label: t("ranking"), icon: Trophy },
  ] }]}>{children}</PortalAppShell>;
}
