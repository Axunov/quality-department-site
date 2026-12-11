import type { Metadata } from "next";
import { ChartNoAxesCombined, ArrowUpRight } from "lucide-react";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import { supplementLocale } from "@/lib/supplements/portal";
import { rankingBackend } from "@/lib/faculty-ranking/config";
import { PublicRanking } from "./public-ranking";
import { RankingWorkspace } from "./workspace";
import styles from "./ranking.module.css";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const t = rankingCopy[supplementLocale((await params).locale)];
  return {title:{absolute:t.title},description:t.subtitle,robots:{index:false,follow:false}};
}

export default async function FacultyRanking({params}: Props) {
  const locale = supplementLocale((await params).locale);
  const t = rankingCopy[locale];
  const backend = rankingBackend();
  return <div className={styles.shell}>
    <header className={styles.top}>
      <a href={`/${locale}/faculty-ranking`} className={styles.brand}><ChartNoAxesCombined size={22} aria-hidden />{t.title}</a>
      <nav className={styles.languages} aria-label={t.language}>{(["ru","uz","en"] as const).map(language =>
        <a key={language} aria-current={language===locale?"page":undefined} href={`/${language}/faculty-ranking`}>{language.toUpperCase()}</a>)}</nav>
      <a href={`/${locale}`} className={styles.return}>{t.home}<ArrowUpRight size={16} aria-hidden /></a>
    </header>
    <main className={styles.main}>
      <section className={styles.hero}><div><span>{t.subtitle}</span><h1>{t.title}</h1><p>{t.intro}</p></div><ChartNoAxesCombined size={120} strokeWidth={1} aria-hidden /></section>
      {backend ? <>
        <PublicRanking locale={locale} {...backend} />
        <details className={styles.panel}>
          <summary>{t.staffWorkspace}</summary>
          <RankingWorkspace locale={locale} {...backend} />
        </details>
      </> : <p className={styles.panel}>{t.unavailable}</p>}
    </main>
  </div>;
}
