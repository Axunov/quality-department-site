"use client";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/routing";
import { PortalAppShell } from "@/components/portals/shell/PortalAppShell";
import { LayoutDashboard, ListChecks, FileText, Users, ClipboardCheck } from "lucide-react";
const copy={ru:{title:"Рабочее пространство",home:"Мои индикаторы",complex:"Комплексная",special:"Специализированная",documents:"Документы",groups:"Рабочие группы",overview:"Обзор аккредитации"},uz:{title:"Iş maydoni",home:"Mening indikatorlarim",complex:"Kompleks",special:"Maxsus",documents:"Hujjatlar",groups:"Işçi guruhlar",overview:"Akkreditatsiya şarhi"},en:{title:"Workspace",home:"My indicators",complex:"Institutional",special:"Programme",documents:"Documents",groups:"Working groups",overview:"Accreditation overview"}};
export default function WorkspaceNavigation({ locale, children }: { locale: string; children: React.ReactNode }) {
  const path = usePathname();
  const shell = useTranslations("PortalShell");
  const l = locale === "uz" || locale === "en" ? locale : "ru";
  const t = copy[l];
  const director = { ru: "Кабинет директора", uz: "Direktor kabineti", en: "Director dashboard" };
  return <PortalAppShell locale={l} title={t.title} groups={[{ items: [
    path === "/accreditation/director" ? { label: director[l], href: "/accreditation/director", icon: LayoutDashboard } :
      { label: t.home, href: "/accreditation/cabinet", icon: LayoutDashboard },
    { label: t.complex, href: "/accreditation/complex", icon: ListChecks },
    { label: t.special, href: "/accreditation/special", icon: ListChecks },
    { label: t.documents, href: "/accreditation/complex/documents", icon: FileText },
    { label: shell("selfAssessment"), href: "/accreditation/complex/self-assessment", icon: ClipboardCheck },
    { label: t.groups, href: "/accreditation/complex/working-groups", icon: Users },
    { label: t.overview, href: "/accreditation", icon: LayoutDashboard, exact: true },
  ] }]}>{children}</PortalAppShell>;
}
