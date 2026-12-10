import type { Metadata } from "next";
import { portalText } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";
import { CriterionChecklist } from "../document-checklist";
import { Languages } from "../portal-parts";
import styles from "../supplements.module.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: { absolute: facultyCopy[supplementLocale((await params).locale)].rubric } };
}

export default async function DocumentGuide({ params }: Props) {
  const locale = supplementLocale((await params).locale);
  const t = facultyCopy[locale];
  return <main className={`${styles.portalMain} ${styles.page}`}>
    <div className={styles.tools}>
      <a className={styles.textLink} href={portalPath(locale)}>{portalText[locale].home}</a>
      <Languages locale={locale} area="documents" />
    </div>
    <section className={`${styles.cabinetHero} ${styles.readingHero}`}>
      <h1>{t.rubric}</h1>
      <p>{t.drafts}</p>
      <p>{t.cap}</p>
      <a className={`${styles.textLink} ${styles.readingSource}`} href="https://lex.uz/uz/docs/-973497" target="_blank" rel="noreferrer">№ 20 · 10.02.2006 · LexUZ</a>
    </section>
    <section className={styles.panel}><CriterionChecklist locale={locale} /></section>
  </main>;
}
