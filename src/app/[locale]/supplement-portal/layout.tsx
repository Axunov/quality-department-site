import { GraduationCap } from "lucide-react";
import type { ReactNode } from "react";
import { SupplementNavigation } from "./supplement-navigation";
import { Link } from "@/i18n/routing";
import { portalText } from "@/lib/supplements/copy";
import { supplementLocale } from "@/lib/supplements/portal";

export default async function PortalLayout({children,params}:{
  children:ReactNode; params:Promise<{locale:string}>;
}) {
  const locale=supplementLocale((await params).locale);
  const t=portalText[locale];
  return <div className="[--portal-sticky-offset:8rem] lg:[--portal-sticky-offset:10rem]">
    <SupplementNavigation><nav aria-label={t.portal} className="border-b border-[var(--border)] bg-[var(--surface-soft)]">
      <div className="container-main flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm font-semibold">
        <Link href="/supplement-portal" className="inline-flex items-center gap-2"><GraduationCap size={18} aria-hidden />{t.portal}</Link>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/supplement-portal/teacher">{t.teacher}</Link>
          <Link href="/">{t.back}</Link>
        </div>
      </div>
    </nav></SupplementNavigation>
    {children}
  </div>;
}
