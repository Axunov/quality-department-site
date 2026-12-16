"use client";
import { accreditationEnabled } from "@/lib/accreditation/availability";

import { learningLocale, learningQualityCopy } from "@/data/learningQualityCopy";

import { usePathname } from "@/i18n/routing";
import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import AdminLogoutButton from "@/components/admin/AdminLogoutButton";
import { LayoutDashboard, Newspaper, FileText, Users, ClipboardList, Building2, GraduationCap, FlaskConical, Mail, ListChecks, Landmark, ShieldCheck, Wrench, BarChart3 } from "lucide-react";
import { PortalAppShell } from "@/components/portals/shell/PortalAppShell";

const labels = {
  ru: {
    panel: "Админ-панель",
    subtitle: "Управление сайтом",
    tools: "Инструменты",
    dashboard: "Обзор",
    news: "Новости",
    institute: "Контингент и ППС",
    documents: "Документы",
    employees: "Сотрудники",
    surveys: "Опрос студентов",
    employerSurveys: "Опрос работодателей",
    graduateSurveys: "Опрос выпускников",
    doctoralSurveys: "Опрос докторантов",
    studentAppeals: "Обращения студентов",
    hemisQuiz: "Тест HEMIS",
    accreditation: "Аккредитация",
    security: "Безопасность",
    monitoring: "Мониторинг опросов",
    site: "← На сайт",
  },
  uz: {
    panel: "Admin panel",
    subtitle: "Saytni boşqariş",
    tools: "Vositalar",
    dashboard: "Umumiy köriniş",
    news: "Yangiliklar",
    institute: "Kontingent va öqituvçilar",
    documents: "Hujjatlar",
    employees: "Xodimlar",
    surveys: "Talabalar sörovi",
    employerSurveys: "Iş beruvçilar sörovi",
    graduateSurveys: "Bitiruvçilar sörovi",
    doctoralSurveys: "Doktorantlar sörovi",
    studentAppeals: "Talabalar murojaatlari",
    hemisQuiz: "HEMIS testi",
    accreditation: "Akkreditatsiya",
    security: "Xavfsizlik",
    monitoring: "Sörovnomalar monitoringi",
    site: "← Saytga qaytiş",
  },
  en: {
    panel: "Admin Panel",
    subtitle: "Website management",
    tools: "Tools",
    dashboard: "Dashboard",
    news: "News",
    institute: "Enrolment and teaching staff",
    documents: "Documents",
    employees: "Employees",
    surveys: "Student survey",
    employerSurveys: "Employer survey",
    graduateSurveys: "Graduate survey",
    doctoralSurveys: "Doctoral survey",
    studentAppeals: "Student appeals",
    hemisQuiz: "HEMIS test",
    accreditation: "Accreditation",
    security: "Security",
    monitoring: "Survey monitoring",
    site: "← Back to site",
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [unreadAppeals, setUnreadAppeals] = useState(0);
  const locale = useLocale();

  const currentLocale: "ru" | "uz" | "en" =
    locale === "uz" || locale === "en" ? locale : "ru";

  const t = labels[currentLocale];

  const isLoginPage = pathname === "/admin/login" || pathname === "/admin/mfa";
  useEffect(() => {
    if (isLoginPage) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/admin/appeal-notifications", { cache: "no-store", signal: controller.signal });
        if (response.ok && !controller.signal.aborted) setUnreadAppeals((await response.json()).unread || 0);
      } catch { /* The admin workspace remains usable when the count is unavailable. */ }
    }
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [isLoginPage, pathname]);

  const menuItems = [
    { href: "/admin", label: t.dashboard, icon: LayoutDashboard },
    { href: "/admin/institute-analytics", label: t.institute, icon: BarChart3 },
    { href: "/admin/news", label: t.news, icon: Newspaper },
    { href: "/admin/documents", label: t.documents, icon: FileText },
    { href: "/admin/employees", label: t.employees, icon: Users },
    { href: "/admin/surveys/teacher", label: t.surveys, icon: ClipboardList },
    { href: "/admin/surveys/employers", label: t.employerSurveys, icon: Building2 },
    { href: "/admin/surveys/graduates", label: t.graduateSurveys, icon: GraduationCap },
    { href: "/admin/surveys/doctoral", label: t.doctoralSurveys, icon: FlaskConical },
    { href: "/admin/surveys/learning-quality", label: learningQualityCopy[learningLocale(locale)].menu, icon: GraduationCap },
    { href: "/admin/tools/appeals", label: t.studentAppeals, icon: Mail, badge: unreadAppeals },
    { href: "/admin/hemis-quiz", label: t.hemisQuiz, icon: ListChecks },
    ...(accreditationEnabled ? [{ href: "/admin/accreditation", label: t.accreditation, icon: Landmark }] : []),
    { href: "/admin/security", label: t.security, icon: ShieldCheck },
    { href: "/admin/monitoring", label: t.monitoring, icon: BarChart3 },
    { href: "/admin/tools",  label: t.tools,  icon: Wrench,},
  ];

  const grouped = {
    ru: ["Обзор и обращения", "Публикации", "Опросы и мониторинг", accreditationEnabled ? "Аккредитация и настройки" : "Настройки"],
    uz: ["Umumiy köriniş va murojaatlar", "Naşrlar", "Sörovlar va monitoring", accreditationEnabled ? "Akkreditatsiya va sozlamalar" : "Sozlamalar"],
    en: ["Overview and appeals", "Publishing", "Surveys and monitoring", accreditationEnabled ? "Accreditation and settings" : "Settings"],
  }[currentLocale];
  const groups = [
    menuItems.filter(item => item.href === "/admin" || item.href === "/admin/tools/appeals"),
    menuItems.filter(item => ["/admin/news", "/admin/documents", "/admin/employees"].includes(item.href)),
    menuItems.filter(item => item.href.startsWith("/admin/surveys/") || ["/admin/monitoring", "/admin/hemis-quiz", "/admin/institute-analytics"].includes(item.href)),
    menuItems.filter(item => ["/admin/accreditation", "/admin/security", "/admin/tools"].includes(item.href)),
  ];
  if (isLoginPage) return children;
  return <PortalAppShell locale={currentLocale} title={t.panel}
    groups={groups.map((items, index) => ({ label: grouped[index], items: items.map(item => ({ ...item, exact: item.href === "/admin" })) }))}
    footer={<AdminLogoutButton />}
    notifications={{ href: "/admin/tools/appeals", label: t.studentAppeals, unread: unreadAppeals }}>
    <main className="admin-content min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
  </PortalAppShell>;
}
