import type { Metadata } from "next";
import { portalText } from "@/lib/supplements/copy";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";
import { Languages } from "../portal-parts";
import styles from "../supplements.module.css";
import { practiceText } from "./copy";
import Practice from "./practice";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = practiceText[supplementLocale((await params).locale)];
  return { title: { absolute: t.title }, description: t.description, robots: { index: false, follow: false } };
}

export default async function PracticePage({ params }: Props) {
  const locale = supplementLocale((await params).locale);
  const t = practiceText[locale];

  return <main className={`${styles.portalMain} ${styles.page}`}>
    <div className={styles.tools}>
      <a className={styles.textLink} href={portalPath(locale)}>{portalText[locale].home}</a>
      <Languages locale={locale} area="demo" />
    </div>
    <section className={styles.cabinetHero}>
      <h1>{t.title}</h1>
      <p>{t.description}</p>
    </section>
    <Practice locale={locale} />
  </main>;
}
