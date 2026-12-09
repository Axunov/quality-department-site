import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { documentText, getSupplementCopy, portalText, type SupplementLocale } from "@/lib/supplements/copy";
import { portalAreas, portalPath, supplementLocale, type PortalArea } from "@/lib/supplements/portal";
import { supplementBackend } from "@/lib/supplements/portal-config";
import { Workspace } from "../workspace";
import { CabinetIcon, Languages } from "../portal-parts";
import { practiceText } from "../demo/copy";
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
      <a className={`${styles.button} ${styles.primary}`} href={portalPath(locale, "demo")}>{practiceText[locale].start}</a>
      <CabinetExample locale={locale} area={area} />
    </>}
    {area === "registration" && <p className={styles.help}>{t.existing} <a className={styles.textLink} href={portalPath(locale, "teacher")}>{copy("signIn")}</a></p>}
    {area === "teacher" && <div className={styles.row}>
      <a className={styles.textLink} href={portalPath(locale, "registration")}>{t.registration}</a>
      <a className={styles.textLink} href={portalPath(locale, "documents")}>{documentText[locale].browse}</a>
    </div>}
  </main>;
}

function CabinetExample({ locale, area }: { locale: SupplementLocale; area: PortalArea }) {
  const t = portalText[locale];
  const copy = getSupplementCopy(locale);
  const exampleName = { ru: "Преподаватель А.", uz: "Oʻqituvchi A.", en: "Lecturer A." }[locale];
  const exampleDepartment = { ru: "Учебная кафедра", uz: "Oʻquv kafedrasi", en: "Teaching department" }[locale];
  const example = {
    registration: [[copy("email"), "lecturer@example.org"], [copy("fullName"), exampleName], [copy("department"), exampleDepartment], [copy("account"), copy("pending")]],
    teacher: [[copy("year"), "2026"], [copy("degree"), "PhD"], [copy("decisionRate"), "20%"], [copy("diploma"), "PDF"]],
    commission: [[copy("cases"), copy("submitted")], [copy("registry"), "EXAMPLE-2026-001"], [copy("confirmed"), "✓"], [copy("recommendationRate"), "20%"]],
    council: [[copy("commissionRef"), "2026 / 12"], [copy("councilRef"), "2026 / 18"], [copy("monthly"), "20%"], [copy("months"), "6"]],
    accounting: [[copy("fullName"), exampleName], [copy("month"), "01/2027"], [copy("monthly"), "20%"], [copy("booked"), "✓"]],
    administration: [[copy("fullName"), exampleName], [copy("staff"), copy("teacher")], [copy("enabled"), "✓"], [copy("assign"), "2026 / 12"]],
  };
  return <section className={styles.panel}>
    <h2>{t.sample}</h2>
    <p className={styles.help}>{t.sampleNotice}</p>
    <dl className={styles.exampleGrid}>{example[area].map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}
