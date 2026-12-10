import type { Metadata } from "next";
import { portalText } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";
import { Languages } from "../portal-parts";
import styles from "../supplements.module.css";
import Practice from "./practice";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = facultyCopy[supplementLocale((await params).locale)];
  return { title:{absolute:t.demo},description:t.demoIntro,robots:{index:false,follow:false} };
}

export default async function PracticePage({ params }: Props) {
  const locale = supplementLocale((await params).locale);
  const t = facultyCopy[locale];
  return <main className={`${styles.portalMain} ${styles.page}`}>
    <div className={styles.tools}>
      <a className={styles.textLink} href={portalPath(locale)}>{portalText[locale].home}</a>
      <Languages locale={locale} area="demo" />
    </div>
    <section className={`${styles.cabinetHero} ${styles.readingHero}`}><h1>{t.demo}</h1><p>{t.demoIntro}</p></section>
    <Practice locale={locale} />
  </main>;
}
