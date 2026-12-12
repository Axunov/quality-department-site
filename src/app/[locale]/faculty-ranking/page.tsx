import type { Metadata } from "next";
import { ChartNoAxesCombined } from "lucide-react";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import { supplementLocale } from "@/lib/supplements/portal";
import { rankingBackend } from "@/lib/faculty-ranking/config";
import { PublicRanking } from "./public-ranking";
import { rankingStyles as styles } from "@/components/portals/styles";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const t = rankingCopy[supplementLocale((await params).locale)];
  return {title:{absolute:t.title},description:t.subtitle,robots:{index:false,follow:false}};
}

export default async function FacultyRanking({params}: Props) {
  const locale = supplementLocale((await params).locale);
  const t = rankingCopy[locale];
  const backend = rankingBackend();
  return <main className={styles.main}>
    <section className={styles.hero}>
      <div><span>{t.subtitle}</span><h1>{t.title}</h1><p>{t.intro}</p></div>
      <ChartNoAxesCombined size={80} strokeWidth={1} aria-hidden />
    </section>
    {backend ? <PublicRanking locale={locale} {...backend} /> : <p className={styles.panel}>{t.unavailable}</p>}
  </main>;
}
