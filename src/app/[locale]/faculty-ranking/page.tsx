import type { Metadata } from "next";
import { Trophy } from "lucide-react";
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
    <section className="relative isolate mb-4 grid min-h-54 items-center gap-5 overflow-hidden rounded-2xl bg-[#0d2748] p-6 text-white sm:grid-cols-[1fr_auto] sm:p-10">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_88%_15%,#32618b_0%,transparent_58%),repeating-linear-gradient(130deg,transparent_0_23px,#aebfe212_24px_25px)]" />
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">{t.title}</h1>
        <p className="mt-3 max-w-xl text-base text-slate-200 sm:text-lg">{t.resultsIntro}</p>
      </div>
      <div aria-hidden className="hidden size-26 place-items-center rounded-full border border-[#e6c585]/50 bg-[#e6c585]/10 text-[#f5d79b] sm:grid">
        <Trophy size={50} strokeWidth={1.35} />
      </div>
    </section>
    {backend ? <PublicRanking locale={locale} {...backend} /> : <p className={styles.panel}>{t.unavailable}</p>}
  </main>;
}
