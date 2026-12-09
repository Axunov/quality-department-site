import type { Metadata } from "next";
import { documentText, getSupplementCopy, portalText } from "@/lib/supplements/copy";
import { documentKinds } from "@/lib/supplements/documents";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";
import { CriterionChecklist } from "../document-checklist";
import { Languages } from "../portal-parts";
import styles from "../supplements.module.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: { absolute: documentText[supplementLocale((await params).locale)].checklist } };
}

export default async function DocumentGuide({ params }: Props) {
  const locale = supplementLocale((await params).locale);
  const t = documentText[locale];
  const c = getSupplementCopy(locale);
  return <main className={`${styles.portalMain} ${styles.page}`}>
    <div className={styles.tools}>
      <a className={styles.textLink} href={portalPath(locale)}>{portalText[locale].home}</a>
      <Languages locale={locale} area="documents" />
    </div>
    <section className={styles.cabinetHero}>
      <h1>{t.checklist}</h1>
      <p>{t.legalNotice}</p>
      <a className={styles.textLink} href="https://lex.uz/uz/docs/-4662181?otherlang=1" target="_blank" rel="noreferrer">{c("law")} · {c("lawDate")}</a>
    </section>
    <section className={styles.panel}>
      <h2>{t.base}</h2>
      <div className={`${styles.grid} ${styles.stack}`}>
        {documentKinds.map(kind => <div className={styles.item} key={kind}>
          <span className={styles.status}>{kind === "diploma" || kind === "recommendation" ? t.required : t.optional}</span>
          <h3>{t[kind]}</h3>
          <p className={styles.help}>{t[`${kind}Help`]}</p>
        </div>)}
      </div>
    </section>
    <section className={styles.panel}><CriterionChecklist locale={locale} /></section>
  </main>;
}
