"use client";
import { accreditationEnabled } from "@/lib/accreditation/availability";


import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ArrowUpRight, GraduationCap, Presentation, BriefcaseBusiness, ClipboardCheck, FileText, LayoutDashboard, MessageSquareText, Trophy } from "lucide-react";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import { portalText } from "@/lib/supplements/copy";
import { Link } from "@/i18n/routing";

const icons=[GraduationCap,Presentation,BriefcaseBusiness,ClipboardCheck];
const copy={
 ru:{
  heading:"Сервисы по ролям",
  roles:["Студенту","Преподавателю","Работодателю","Эксперту"],
  actions:[["Пройти студенческий опрос","Подать обращение","Проверить статус обращения"],["Пройти тест HEMIS","Открыть документы","Посмотреть результаты опросов"],["Пройти опрос работодателей","Открыть аналитику","Связаться с отделом"],["Войти в кабинет аккредитации","Комплексная аккредитация","Специализированная аккредитация"]],
 },
 uz:{
  heading:"Rollar böyiça xizmatlar",
  roles:["Talabaga","Öqituvçiga","Iş beruvçiga","Ekspertga"],
  actions:[["Talabalar sörovida qatnaşiş","Murojaat yuboriş","Murojaat holatini tekşiriş"],["HEMIS testidan ötiş","Hujjatlarni oçiş","Sörov natijalarini köriş"],["Iş beruvçilar sörovida qatnaşiş","Tahlilni oçiş","Bölim bilan boğlaniş"],["Akkreditatsiya kabinetiga kiriş","Kompleks akkreditatsiya","Maxsus akkreditatsiya"]],
 },
 en:{
  heading:"Services by role",
  roles:["Student","Teacher","Employer","Expert"],
  actions:[["Take a student survey","Submit an appeal","Track an appeal"],["Take the HEMIS test","Open documents","View survey results"],["Take the employer survey","Open institute analytics","Contact the department"],["Sign in to accreditation","Institutional accreditation","Programme accreditation"]],
 },
} as const;

const routes=[
 ["/surveys?audience=students","/appeals","/appeals#track"],
 ["/teacher/login","/documents","/monitoring"],
 ["/surveys/employers","/analytics","/contacts"],
 ["/accreditation/login","/accreditation?type=complex","/accreditation?type=special"],
] as const;

export function ServiceHub({ locale, supplementHref = "/supplement-portal" }: { locale: string; supplementHref?: string }) {
  const language = locale === "uz" || locale === "en" ? locale : "ru";
  const t = copy[language];
  const labels = useTranslations("PortalShell");
  const [role, setRole] = useState(0);
  const titleId = useId();
  const actions = [
    { href: "/surveys", label: labels("takeSurvey"), icon: ClipboardCheck },
    { href: "/appeals", label: labels("submitAppeal"), icon: MessageSquareText },
    { href: "/documents", label: labels("findDocument"), icon: FileText },
    { href: "/portal", label: labels("openAccount"), icon: LayoutDashboard },
  ];

  return <section id="services" className="container-main grid scroll-mt-28 gap-3 py-8 sm:py-12" aria-labelledby={titleId}>
    <h2 id={titleId} className="mb-1 text-2xl font-extrabold leading-tight text-foreground sm:text-3xl">{labels("services")}</h2>
    <div className="grid min-w-0 gap-3 md:grid-cols-[1.18fr_1fr]">
      <Link href={supplementHref} className="group grid content-start gap-4 rounded-[var(--radius-xl)] border border-transparent bg-academic px-5 py-6 !text-white shadow-panel sm:p-8">
        <div className="flex justify-between gap-4">
          <GraduationCap className="size-8 text-blue-200" aria-hidden />
          <ArrowUpRight className="size-5" aria-hidden />
        </div>
        <div>
          <h3 className="text-xl font-extrabold sm:text-2xl">{labels("academic")}</h3>
          <p className="mt-2 max-w-[49ch] text-sm leading-6 text-blue-100">{portalText[language].teacherHelp}</p>
        </div>
        <span className="text-sm font-bold group-hover:underline">{labels("openAccount")}</span>
      </Link>
      <section className="grid content-start gap-4 rounded-[var(--radius-xl)] border border-border bg-card px-5 py-6 shadow-panel sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <ClipboardCheck className="size-8 shrink-0 text-emerald-ink" aria-hidden />
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-foreground">
            {labels(accreditationEnabled ? "active" : "paused")}
          </span>
        </div>
        <div>
          <h3 className="text-xl font-extrabold sm:text-2xl">{labels("accreditation")}</h3>
          <p className="mt-2 max-w-[49ch] text-sm leading-6 text-muted-foreground">{labels(accreditationEnabled ? "accreditationHelp" : "accreditationPaused")}</p>
        </div>
        {accreditationEnabled && <Link href="/accreditation/login" className="inline-flex items-center gap-2 text-sm font-bold text-brand hover:underline">
          {labels("openAccount")}<ArrowUpRight className="size-4" aria-hidden />
        </Link>}
      </section>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {actions.map(({ href, label, icon: Icon }) => <Link key={href} href={href}
        className="flex min-h-16 items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 text-sm font-bold hover:border-brand hover:text-brand sm:px-4">
        <Icon className="size-5 shrink-0 text-brand" aria-hidden /><span>{label}</span>
      </Link>)}
    </div>
    <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr]">
      <section className="rounded-[var(--radius-xl)] border border-border bg-card p-4 sm:p-6" aria-labelledby={`${titleId}-roles`}>
        <h3 id={`${titleId}-roles`} className="font-bold">{t.heading}</h3>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-labelledby={`${titleId}-roles`}>
          {t.roles.map((label, index) => {
            const Icon = icons[index];
            return <button key={label} type="button" aria-pressed={index === role} onClick={() => setRole(index)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border px-2.5 text-sm hover:bg-secondary aria-pressed:border-brand aria-pressed:bg-secondary aria-pressed:font-bold aria-pressed:text-brand">
              <Icon size={16} aria-hidden />{label}
            </button>;
          })}
        </div>
        <ul className="mt-3 grid items-start gap-1" aria-live="polite">
          {(accreditationEnabled || role !== 3) && t.actions[role].map((label, index) =>
            <li key={label}><Link href={routes[role][index]} className="flex w-fit items-start gap-2 py-1.5 text-sm font-semibold text-brand hover:underline">
              {label}<ArrowUpRight className="mt-0.5 size-4 shrink-0" aria-hidden />
            </Link></li>
          )}
          {!accreditationEnabled && role === 3 && <li className="py-1.5 text-sm text-muted-foreground">{labels("accreditationPaused")}</li>}
        </ul>
      </section>
      <Link href="/faculty-ranking" className="group grid content-start gap-3 rounded-[var(--radius-xl)] border border-border bg-card p-4 hover:border-brand sm:p-6">
        <Trophy className="size-7 text-emerald-ink" aria-hidden />
        <h3 className="text-lg font-bold group-hover:text-brand">{rankingCopy[language].title}</h3>
        <p className="text-sm leading-6 text-muted-foreground">{rankingCopy[language].resultsIntro}</p>
        <span className="flex items-center gap-2 text-sm font-semibold text-brand">{labels("publicRanking")}<ArrowUpRight className="size-4" aria-hidden /></span>
      </Link>
    </div>
  </section>;
}
