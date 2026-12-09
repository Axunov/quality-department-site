import type { Metadata } from "next";
import { Layers3 } from "lucide-react";
import { documentText, getSupplementCopy, portalText } from "@/lib/supplements/copy";
import { supplementBackend } from "@/lib/supplements/portal-config";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";
import { Calculator } from "./workspace";
import { Languages, StaffCards } from "./portal-parts";
import { practiceText } from "./demo/copy";
import styles from "./supplements.module.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = supplementLocale((await params).locale);
  const t = portalText[locale];
  return {
    title: { absolute: t.portal }, description: t.platformDescription,
    alternates: { canonical: portalPath(locale), languages: { ru: portalPath("ru"), uz: portalPath("uz"), en: portalPath("en") } },
  };
}

export default async function PortalHome({ params }: Props) {
  const locale = supplementLocale((await params).locale);
  const t = portalText[locale];
  const copy = getSupplementCopy(locale);
  const live = Boolean(supplementBackend());
  const practiceLink = <a href={portalPath(locale, "demo")}>{practiceText[locale].start}</a>;
  const institute = locale === "ru" ? "СБУМИПТК" : "SBUMIPTK";
  return <main className={`${styles.portalMain} ${styles.page}`}>
    <div className={styles.tools}><Languages locale={locale} /></div>
    <section className={styles.hero}>
      <div>
        <div className={styles.kicker}>{institute} <span>· {copy("law")}</span></div>
        <h1>{t.portal}</h1>
        <p>{t.platformDescription}</p>
        <div className={styles.heroLinks}>
          {!live && practiceLink}
          <a href={portalPath(locale, "registration")}>{t.registration}</a>
          <a href={portalPath(locale, "teacher")}>{copy("signIn")}</a>
          {live && practiceLink}
          <a href={portalPath(locale, "documents")}>{documentText[locale].browse}</a>
        </div>
      </div>
      <aside className={styles.heroRates} aria-label={copy("degree")}>
        <span>{copy("limitPhd")}</span>
        <span>{copy("limitDsc")}</span>
      </aside>
    </section>
    <StaffCards locale={locale} />
    <section className={styles.info} id="rules">
      <div><h2><Layers3 size={19} aria-hidden />{copy("workflow")}</h2><p>{copy("flow")}</p></div>
      <div><p>{copy("titleRule")}</p><p>{copy("sourceRule")}</p>
        <a className={styles.textLink} href="https://lex.uz/uz/docs/-4662181?otherlang=1" target="_blank" rel="noreferrer">{copy("law")} · {copy("lawDate")}</a>
      </div>
    </section>
    <Calculator locale={locale} />
  </main>;
}
