import type { Metadata } from "next";
import { GraduationCap, LayoutDashboard, Trophy } from "lucide-react";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import { supplementLocale } from "@/lib/supplements/portal";
import { rankingBackend } from "@/lib/faculty-ranking/config";
import { evidenceCopy } from "@/lib/faculty-ranking/evidence-copy";
import { PublicRanking } from "./public-ranking";

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({params}: Props): Promise<Metadata> {
  const t = rankingCopy[supplementLocale((await params).locale)];
  return {title:{absolute:t.title},description:t.subtitle,robots:{index:false,follow:false}};
}

export default async function FacultyRanking({params}: Props) {
  const locale = supplementLocale((await params).locale);
  const t = rankingCopy[locale];
  const backend = rankingBackend();
  return <main className="ranking-main">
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
    <div className="mb-4 flex flex-wrap gap-3"><a href={`/${locale}/faculty-ranking/teacher`} className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"><GraduationCap size={20}/>{evidenceCopy[locale].teacher}</a><a href={`/${locale}/faculty-ranking/manage`} className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-5 py-3 font-semibold text-foreground"><LayoutDashboard size={20}/>{t.staffWorkspace}</a></div>
    {backend ? <PublicRanking locale={locale} {...backend} /> : <p className="portal-panel">{t.unavailable}</p>}
  </main>;
}

