import type { Metadata } from "next";
import { getSupplementCopy, portalText } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { academicYear, maxFacultyScore } from "@/lib/supplements/faculty";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";
import { SectionCards } from "./document-checklist";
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
    <section className={styles.hero}>
      <div>
        <div className={styles.kicker}>{academicYear}</div>
        <h1>{t.heading}</h1>
        <p>{t.intro}</p>
        <div className={styles.heroLinks}>
          <a href={portalPath(locale,"teacher")}>{c("signIn")}</a>
          <a href={portalPath(locale,"registration")}>{p.registration}</a>
          <a href={portalPath(locale,"documents")}>{t.rubric}</a>
          <a href={portalPath(locale,"demo")}>{t.demo}</a>
        </div>
      </div>
      <aside className={styles.heroRates} aria-label={t.total}><span>{maxFacultyScore} · {t.score}</span></aside>
    </section>
    <section className={styles.panel}><h2>{t.sections}</h2><SectionCards locale={locale} /></section>
    <StaffCards locale={locale} />
  </main>;
}
