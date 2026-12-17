import { Link } from "@/i18n/routing";
import type { Metadata } from "next";
import { portalText } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { portalRoute, supplementLocale } from "@/lib/supplements/portal";
import { CriterionChecklist } from "../document-checklist";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: { absolute: facultyCopy[supplementLocale((await params).locale)].rubric } };
}

export default async function DocumentGuide({ params }: Props) {
  const locale = supplementLocale((await params).locale);
  const t = facultyCopy[locale];
  return <main className="ranking-main evaluation-page">
    <div className="evaluation-tools">
      <Link className="evaluation-text-link" href={portalRoute()}>{portalText[locale].home}</Link>
    </div>
    <section className="evaluation-cabinet-hero evaluation-reading-hero">
      <h1>{t.rubric}</h1>
      <p>{t.drafts}</p>
      <p>{t.cap}</p>
    </section>
    <section className="portal-panel"><CriterionChecklist locale={locale} /></section>
  </main>;
}
