import { GraduationCap } from "lucide-react";
import type { ReactNode } from "react";
import { portalText } from "@/lib/supplements/copy";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";
import styles from "./supplements.module.css";

export default async function PortalLayout({ children, params }: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = supplementLocale((await params).locale);
  const t = portalText[locale];
  return <div className={styles.portalShell}>
    <header className={styles.topbar}>
      <div className={styles.topbarInner}>
        <a className={styles.brand} href={portalPath(locale)}>
          <span className={styles.brandIcon}><GraduationCap size={22} aria-hidden /></span>{t.portal}
        </a>
        <nav className={styles.portalNav} aria-label={t.home}>
          <a href={portalPath(locale, "teacher")}>{t.teacher}</a>
          <a className={styles.parentSite} href={`https://qualitydepartment.netlify.app/${locale}`}>{t.back}</a>
        </nav>
      </div>
    </header>
    {children}
  </div>;
}
