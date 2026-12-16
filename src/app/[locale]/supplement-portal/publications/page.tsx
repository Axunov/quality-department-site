import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { SupplementShell } from "@/components/portals/shell/SupplementShell";
import { facultyBreakdown } from "@/lib/supplements/faculty";
import { supplementLocale } from "@/lib/supplements/portal";

export default async function Publications({params}:{params:Promise<{locale:string}>}) {
  const locale=supplementLocale((await params).locale);
  const t=await getTranslations({locale,namespace:"FacultyUpgrade"});
  const shell=await getTranslations({locale,namespace:"PortalShell"});
  return <SupplementShell area="publications" locale={locale}>
    <main className="container-main py-6">
      <header className="campus-banner">
        <h1 className="text-3xl font-black sm:text-4xl">{t("publications")}</h1>
        <p className="mt-2 max-w-prose">{t("publicationsHelp")}</p>
      </header>
      <section className="mt-4 grid gap-3 sm:grid-cols-2">
        {facultyBreakdown.publications.map(item=><article key={item.id} className="campus-card">
          <h2 className="font-bold">{item.label[locale]}</h2>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-brand">{item.max}</p>
        </article>)}
      </section>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/supplement-portal/teacher" className="evaluation-primary">{t("dossier")}</Link>
        <Link href="/faculty-ranking" className="evaluation-button">{shell("publicRanking")}</Link>
      </div>
    </main>
  </SupplementShell>;
}
