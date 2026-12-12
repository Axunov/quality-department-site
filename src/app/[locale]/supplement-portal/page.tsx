import { Link } from "@/i18n/routing";
import { ArrowDown, ArrowUpRight, BookOpen, ClipboardList, GraduationCap, ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { getSupplementCopy, portalText } from "@/lib/supplements/copy";
import { evaluationUi } from "@/lib/supplements/interface-copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { academicYear, facultyRubric, facultySections, maxFacultyScore, sectionMax } from "@/lib/supplements/faculty";
import { portalPath, portalRoute, supplementLocale } from "@/lib/supplements/portal";
import { StaffCards } from "./portal-parts";
import { supplementStyles as styles } from "@/components/portals/styles";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = supplementLocale((await params).locale);
  const t = facultyCopy[locale];
  return {
    title: { absolute: t.heading }, description: t.intro,
    alternates: { canonical: portalPath(locale), languages: { ru: portalPath("ru"), uz: portalPath("uz"), en: portalPath("en") } },
  };
}

export default async function PortalHome({ params }: Props) {
  const locale = supplementLocale((await params).locale);
  const t = facultyCopy[locale];
  const p = portalText[locale];
  const c = getSupplementCopy(locale);
  return <main className={`${styles.portalMain} ${styles.page}`}>
    <section className={`${styles.publicHero} border-0 !bg-[#0d2748] !text-white`}>
      <div className="relative isolate grid content-center overflow-hidden px-6 py-10 sm:p-10 lg:p-12">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_5%,#316085_0%,transparent_58%),repeating-linear-gradient(135deg,transparent_0_25px,#aebfe215_26px_27px)]" />
        <div className="flex w-fit items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-sm font-semibold">
          <ListChecks size={17} aria-hidden />{academicYear}
        </div>
        <h1 className="text-white">{t.heading}</h1>
        <p className="max-w-lg text-slate-200">{t.intro}</p>
        <div className="mt-6 flex flex-wrap gap-2 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-2 [&_a]:rounded-lg [&_a]:border [&_a]:border-white/35 [&_a]:px-3.5 [&_a]:py-2 [&_a]:text-sm [&_a]:font-semibold [&_a]:text-white [&_a]:hover:bg-white/15 [&_a:first-child]:bg-white [&_a:first-child]:!text-[#0d2748]">
          <Link href={portalRoute("teacher")}><GraduationCap size={18} aria-hidden />{p.teacher}</Link>
          <Link href={portalRoute("registration")}>{p.registration}</Link>
          <a href="#staff">{p.staff}<ArrowDown size={16} aria-hidden /></a>
        </div>
      </div>
      <aside className={`${styles.rubricOverview} !bg-[var(--surface)] text-[var(--foreground)]`} aria-label={t.total}>
        <div className={styles.overviewHeading}><ClipboardList size={23} aria-hidden /><span>{t.rubric}</span></div>
        <div className={styles.overviewScore}><strong className="motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700">{maxFacultyScore}</strong><span>{evaluationUi[locale].scoreUnit}<br />{facultyRubric.length} {c("criteriaLabel")}</span></div>
        <ul>{facultySections.map(section => <li key={section}>
          <span className="flex min-w-0 items-center gap-2"><span aria-hidden className="size-2 shrink-0 rounded-full bg-[var(--accent)]" />{t[section]}</span>
          <strong className="tabular-nums">{sectionMax(section)}</strong>
        </li>)}</ul>
      </aside>
    </section>
    <div className={styles.portalResources}>
      <Link href={portalRoute("documents")}><BookOpen size={20} aria-hidden /><strong>{t.rubric}</strong><ArrowUpRight size={16} aria-hidden /></Link>
      <Link href={portalRoute("demo")}><ClipboardList size={20} aria-hidden /><strong>{t.demo}</strong><ArrowUpRight size={16} aria-hidden /></Link>
    </div>
    <StaffCards locale={locale} />
  </main>;
}
