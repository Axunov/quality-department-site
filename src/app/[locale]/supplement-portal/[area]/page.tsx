import { Link } from "@/i18n/routing";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { portalText } from "@/lib/supplements/copy";
import { portalAreas, portalRoute, supplementLocale } from "@/lib/supplements/portal";
import { supplementBackend } from "@/lib/supplements/portal-config";
import { SupplementShell } from "@/components/portals/shell/SupplementShell";
import { Workspace } from "../workspace";
import { CabinetIcon } from "../portal-parts";
import { academicYear } from "@/lib/supplements/faculty";
import { facultyCopy } from "@/lib/supplements/faculty-copy";

type Props = { params: Promise<{ locale: string; area: string }> };

export function generateStaticParams() {
  return [...portalAreas, "commission", "council", "accounting"].map(area => ({ area }));
}
export const dynamicParams = false;

async function cabinetParams({ params }: Props) {
  const values = await params;
  const area = portalAreas.find(candidate => candidate === values.area);
  if (["commission", "council", "accounting"].includes(values.area)) redirect(`/${supplementLocale(values.locale)}/supplement-portal`);
  if (!area) notFound();
  return { area, locale: supplementLocale(values.locale) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { area, locale } = await cabinetParams(props);
  return { title: { absolute: portalText[locale][area] }, robots: { index: false, follow: false } };
}

export default async function CabinetPage(props: Props) {
  const { area, locale } = await cabinetParams(props);
  const t = portalText[locale];
  const backend = supplementBackend();
  return <SupplementShell area={area} locale={locale}><main className="ranking-main evaluation-page">
    <div className="evaluation-tools">
      <Link className="evaluation-text-link" href={portalRoute()}>{t.home}</Link>
    </div>
    <section className="evaluation-cabinet-hero">
      <CabinetIcon area={area} />
      <div><h1>{t[area]}</h1><p>{t[`${area}Help`]}</p></div>
      <span className="ranking-tag">{academicYear}</span>
    </section>
    {backend ? <Workspace {...backend} locale={locale} area={area} /> : <>
      <p className="ranking-notice" role="status">{t.unavailable}</p>
      <Link className="evaluation-primary" href={portalRoute("documents")}>{facultyCopy[locale].rubric}</Link>
    </>}
    {area === "teacher" && <div className="ranking-row">
      <Link className="evaluation-text-link" href={portalRoute("registration")}>{t.registration}</Link>
      <Link className="evaluation-text-link" href={portalRoute("documents")}>{facultyCopy[locale].rubric}</Link>
    </div>}
  </main></SupplementShell>;
}
