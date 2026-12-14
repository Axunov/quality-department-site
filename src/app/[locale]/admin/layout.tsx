"use client";
import { accreditationEnabled } from "@/lib/accreditation/availability";

import { learningLocale, learningQualityCopy } from "@/data/learningQualityCopy";

import { Link, usePathname } from "@/i18n/routing";
import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import AdminLogoutButton from "@/components/admin/AdminLogoutButton";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { LayoutDashboard, Newspaper, FileText, Users, ClipboardList, Building2, GraduationCap, FlaskConical, Mail, ListChecks, Landmark, ShieldCheck, Wrench, BarChart3, Menu, X } from "lucide-react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ThemeToggle from "@/components/layout/ThemeToggle";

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
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [unreadAppeals, setUnreadAppeals] = useState(0);
  const locale = useLocale();

  const currentLocale: "ru" | "uz" | "en" =
    locale === "uz" || locale === "en" ? locale : "ru";

  const t = labels[currentLocale];

  const isLoginPage = pathname === "/admin/login" || pathname === "/admin/mfa";
  useEffect(() => {
    if (isLoginPage) return;
    const load = async () => { const response = await fetch("/api/admin/appeal-notifications", { cache: "no-store" }); if (response.ok) setUnreadAppeals((await response.json()).unread || 0); };
    void load(); const timer = window.setInterval(load, 60_000); return () => window.clearInterval(timer);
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
  const currentItem = menuItems.filter(item => pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href + "/")))
    .sort((a, b) => b.href.length - a.href.length)[0];

  if (isLoginPage) {
    return <>{children}</>;
  }

  return (
    <main className="admin-shell min-h-screen bg-slate-50">
      <DashboardLayout admin sidebar={<>
          <div className="flex items-start justify-between gap-3">
            <div>
            <h1 className="text-lg font-bold">{t.panel}</h1>
            <p className="mt-1 text-xs text-slate-500">{t.subtitle}</p>
            </div>
            <div className="flex gap-1"><ThemeToggle/><button type="button" className="header-control md:hidden" onClick={()=>setNavigationOpen(v=>!v)} aria-expanded={navigationOpen} aria-controls="admin-navigation" aria-label={t.tools}>{navigationOpen?<X size={18}/>:<Menu size={18}/>}</button></div>
          </div>

          <nav id="admin-navigation" className={`${navigationOpen ? "grid" : "hidden"} mt-5 gap-1 md:block md:space-y-1`}>
            {groups.map((items, index) => <div key={grouped[index]} className="mb-4" role="group" aria-label={grouped[index]}>
              <p className="mb-1 px-3 text-xs font-bold text-slate-500">{grouped[index]}</p>
              {items.map((item) => {
              const active = currentItem?.href === item.href;
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={()=>setNavigationOpen(false)}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition ${
                    active
                      ? "bg-blue-50 font-semibold text-blue-800"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Icon size={17} className="shrink-0"/>
                  {item.label}
                  {Boolean(item.badge) && <span className="ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-red-600 px-2 py-0.5 text-xs font-black text-white">{item.badge}</span>}
                </Link>
              );
            })}
            </div>)}

            <Link
              href="/"
              className="block rounded-lg bg-slate-100 px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-200 md:mt-6"
            >
              {t.site}
            </Link>
            <AdminLogoutButton />
          </nav>
      </>}>

        <section><div className="admin-topbar"><p className="text-sm font-semibold text-slate-600">{currentItem?.label || t.panel}</p><LanguageSwitcher/></div><div className="p-4 sm:p-6 lg:p-8">{children}</div></section>
      </DashboardLayout>
    </main>
  );
}
