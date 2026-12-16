"use client";

import { useLocale } from "next-intl";
import { Bell, LayoutDashboard, Mail } from "lucide-react";
import { usePathname } from "@/i18n/routing";
import { portalLocale, portalUI } from "@/data/portal";
import { PortalAppShell } from "@/components/portals/shell/PortalAppShell";

const copy = {
  ru: ["Обзор", "Мои обращения", "Уведомления"],
  uz: ["Umumiy köriniş", "Mening murojaatlarim", "Bildirişnomalar"],
  en: ["Overview", "My appeals", "Notifications"],
};

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  const l = portalLocale(useLocale());
  const path = usePathname();
  if (path === "/student/login") return children;

  const [overview, appeals, notifications] = copy[l];
  return <PortalAppShell locale={l} title={portalUI[l].student[0]} groups={[{ items: [
    { label: overview, href: "/student", icon: LayoutDashboard, exact: true },
    { label: appeals, href: "/student/appeals", icon: Mail },
    { label: notifications, href: "/student/notifications", icon: Bell },
  ] }]} notifications={{ href: "/student/notifications", label: notifications }}>
    {children}
  </PortalAppShell>;
}
