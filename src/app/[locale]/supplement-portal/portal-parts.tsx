import { Link } from "@/i18n/routing";
import { ArrowUpRight, Building2, ClipboardCheck, GraduationCap, Landmark, ReceiptText, UserRoundCog, UserRoundPlus } from "lucide-react";
import { portalText, type SupplementLocale } from "@/lib/supplements/copy";
import { portalRoute, type PortalArea } from "@/lib/supplements/portal";
import { supplementStyles as styles } from "@/components/portals/styles";

const icons = {
  registration: UserRoundPlus, teacher: GraduationCap, commission: ClipboardCheck,
  council: Landmark, accounting: ReceiptText, administration: UserRoundCog,
};

export function StaffCards({ locale }: { locale: SupplementLocale }) {
  const t = portalText[locale];
  return <section id="staff" className={styles.staffSection}>
    <h2><Building2 size={21} aria-hidden /> {t.staff}</h2>
    <div className={styles.roleGrid}>
      {(["commission","council","accounting","administration"] as const).map(area => {
        const Icon = icons[area];
        return <Link key={area} className={styles.roleCard} href={portalRoute(area)}>
          <span className={styles.cardIcon}><Icon size={22} aria-hidden /></span>
          <h3>{t[area]}</h3>
          <p>{t[`${area}Help`]}</p>
          <span className={styles.cardAction}><ArrowUpRight size={16} aria-hidden /></span>
        </Link>;
      })}
    </div>
  </section>;
}

export function CabinetIcon({ area }: { area: PortalArea }) {
  const Icon = icons[area];
  return <span className={styles.cardIcon}><Icon size={22} aria-hidden /></span>;
}
