import { Link } from "@/i18n/routing";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { portalText } from "@/lib/supplements/copy";
import { portalAreas, portalRoute, supplementLocale } from "@/lib/supplements/portal";
import { supplementBackend } from "@/lib/supplements/portal-config";
import { Workspace } from "../workspace";
import { CabinetIcon } from "../portal-parts";
import { academicYear } from "@/lib/supplements/faculty";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { supplementStyles as styles } from "@/components/portals/styles";

type Props = { params: Promise<{ locale: string; area: string }> };

export function generateStaticParams() {
  return portalAreas.map(area => ({ area }));
}
export const dynamicParams = false;

async function cabinetParams({ params }: Props) {
  const values = await params;
  const area = portalAreas.find(candidate => candidate === values.area);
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
  return <main className={`${styles.portalMain} ${styles.page}`}>
    <div className={styles.tools}>
      <Link className={styles.textLink} href={portalRoute()}>{t.home}</Link>
    </div>
    <section className={styles.cabinetHero}>
      <CabinetIcon area={area} />
      <div><h1>{t[area]}</h1><p>{t[`${area}Help`]}</p></div>
      <span className={styles.yearLabel}>{academicYear}</span>
    </section>
    {backend ? <Workspace {...backend} locale={locale} area={area} /> : <>
      <p className={styles.notice} role="status">{t.unavailable}</p>
      <Link className={`${styles.primary}`} href={portalRoute("demo")}>{facultyCopy[locale].demo}</Link>
    </>}
    {area === "teacher" && <div className={styles.row}>
      <Link className={styles.textLink} href={portalRoute("registration")}>{t.registration}</Link>
      <Link className={styles.textLink} href={portalRoute("documents")}>{facultyCopy[locale].rubric}</Link>
    </div>}
  </main>;
}
