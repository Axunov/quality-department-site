import { ArrowDown, ArrowUpRight, BookOpen, ClipboardList, GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import { getSupplementCopy, portalText } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { academicYear, facultyRubric, facultySections, maxFacultyScore, sectionMax } from "@/lib/supplements/faculty";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";
import { Languages, StaffCards } from "./portal-parts";
import styles from "./supplements.module.css";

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
    <div className={styles.tools}><Languages locale={locale} /></div>
    <section className={styles.publicHero}>
      <div className={styles.publicHeroIntro}>
        <span className={styles.yearLabel}>{academicYear}</span>
        <h1>{t.heading}</h1>
        <p>{t.intro}</p>
        <div className={styles.heroLinks}>
          <a href={portalPath(locale,"teacher")}><GraduationCap size={18} aria-hidden />{p.teacher}</a>
          <a href={portalPath(locale,"registration")}>{p.registration}</a>
          <a href="#staff">{p.staff}<ArrowDown size={16} aria-hidden /></a>
        </div>
      </div>
      <aside className={styles.rubricOverview} aria-label={t.total}>
        <div className={styles.overviewHeading}><ClipboardList size={23} aria-hidden /><span>{t.rubric}</span></div>
        <div className={styles.overviewScore}><strong>{maxFacultyScore}</strong><span>{t.score.toLocaleLowerCase(locale)}<br />{facultyRubric.length} {c("criteriaLabel")}</span></div>
        <ul>{facultySections.map(section => <li key={section}><span>{t[section]}</span><strong>{sectionMax(section)}</strong></li>)}</ul>
      </aside>
    </section>
    <div className={styles.portalResources}>
      <a href={portalPath(locale,"documents")}><BookOpen size={20} aria-hidden /><strong>{t.rubric}</strong><ArrowUpRight size={16} aria-hidden /></a>
      <a href={portalPath(locale,"demo")}><ClipboardList size={20} aria-hidden /><strong>{t.demo}</strong><ArrowUpRight size={16} aria-hidden /></a>
    </div>
    <StaffCards locale={locale} />
  </main>;
}
