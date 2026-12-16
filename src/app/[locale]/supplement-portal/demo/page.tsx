import { Link } from "@/i18n/routing";
import type { Metadata } from "next";
import { portalText } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { portalRoute, supplementLocale } from "@/lib/supplements/portal";
import Practice from "./practice";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = facultyCopy[supplementLocale((await params).locale)];
  return { title:{absolute:t.demo},description:t.demoIntro,robots:{index:false,follow:false} };
}

export default async function PracticePage({ params }: Props) {
  const locale = supplementLocale((await params).locale);
  const t = facultyCopy[locale];
  return <main className="ranking-main evaluation-page">
    <div className="evaluation-tools">
      <Link className="evaluation-text-link" href={portalRoute()}>{portalText[locale].home}</Link>
    </div>
    <section className="evaluation-cabinet-hero evaluation-reading-hero"><h1>{t.demo}</h1><p>{t.demoIntro}</p></section>
    <Practice locale={locale} />
  </main>;
}
