import { ArrowUpRight, Building2, ClipboardCheck, GraduationCap, Landmark, ReceiptText, UserRoundCog, UserRoundPlus } from "lucide-react";
import { portalText, type SupplementLocale } from "@/lib/supplements/copy";
import { portalPath, type PortalArea } from "@/lib/supplements/portal";
import styles from "./supplements.module.css";

const icons = {
  registration: UserRoundPlus, teacher: GraduationCap, commission: ClipboardCheck,
  council: Landmark, accounting: ReceiptText, administration: UserRoundCog,
};

export function Languages({ locale, area }: { locale: SupplementLocale; area?: PortalArea | "demo" | "documents" }) {
  return <nav className={styles.languages} aria-label={portalText[locale].language}>
    {(["ru", "uz", "en"] as const).map(language => <a
      key={language} href={portalPath(language, area)} hrefLang={language} lang={language}
      aria-current={locale === language ? "page" : undefined}>{language.toUpperCase()}</a>)}
  </nav>;
}

export function StaffCards({ locale }: { locale: SupplementLocale }) {
  const t = portalText[locale];
  return <section id="staff" className={styles.staffSection}>
    <h2><Building2 size={21} aria-hidden /> {t.staff}</h2>
    <div className={styles.roleGrid}>
      {(["commission","council","accounting","administration"] as const).map(area => {
        const Icon = icons[area];
        return <a key={area} className={styles.roleCard} href={portalPath(locale, area)}>
          <span className={styles.cardIcon}><Icon size={22} aria-hidden /></span>
          <h3>{t[area]}</h3>
          <p>{t[`${area}Help`]}</p>
          <span className={styles.cardAction}><ArrowUpRight size={16} aria-hidden /></span>
        </a>;
      })}
    </div>
  </section>;
}

export function CabinetIcon({ area }: { area: PortalArea }) {
  const Icon = icons[area];
  return <span className={styles.cardIcon}><Icon size={22} aria-hidden /></span>;
}
