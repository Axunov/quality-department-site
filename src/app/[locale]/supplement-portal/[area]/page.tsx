import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSupplementCopy, portalText } from "@/lib/supplements/copy";
import { portalAreas, portalPath, supplementLocale } from "@/lib/supplements/portal";
import { supplementBackend } from "@/lib/supplements/portal-config";
import { Workspace } from "../workspace";
import { CabinetIcon, Languages } from "../portal-parts";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import styles from "../supplements.module.css";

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
  const copy = getSupplementCopy(locale);
  const backend = supplementBackend();
  return <main className={`${styles.portalMain} ${styles.page}`}>
    <div className={styles.tools}>
      <a className={styles.textLink} href={portalPath(locale)}>{t.home}</a>
      <Languages locale={locale} area={area} />
    </div>
    <section className={styles.cabinetHero}>
      <CabinetIcon area={area} />
      <h1>{t[area]}</h1>
      <p>{t[`${area}Help`]}</p>
    </section>
    {backend ? <Workspace {...backend} locale={locale} area={area} /> : <>
      <p className={styles.notice} role="status">{t.unavailable}</p>
      <a className={`${styles.button} ${styles.primary}`} href={portalPath(locale, "demo")}>{facultyCopy[locale].demo}</a>
    </>}
    {area === "registration" && <p className={styles.help}>{t.existing} <a className={styles.textLink} href={portalPath(locale, "teacher")}>{copy("signIn")}</a></p>}
    {area === "teacher" && <div className={styles.row}>
      <a className={styles.textLink} href={portalPath(locale, "registration")}>{t.registration}</a>
      <a className={styles.textLink} href={portalPath(locale, "documents")}>{facultyCopy[locale].rubric}</a>
    </div>}
  </main>;
}
