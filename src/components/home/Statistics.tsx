import { ArrowUpRight, GraduationCap, UsersRound } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { instituteNumberLocale, snapshotDate, type Language } from "@/lib/institute/copy";
import type { Staff, Students } from "@/lib/institute/types";

export async function Statistics({ locale, students, staff }: {
  locale: Language; students: Students | null; staff: Staff | null;
}) {
  if (!students && !staff) return null;
  const t = await getTranslations({ locale, namespace: "PortalShell" });
  const formatter = new Intl.NumberFormat(instituteNumberLocale(locale));
  const stats = [
    { snapshot: students, key: "studentHeadcount", section: "students", icon: UsersRound },
    { snapshot: staff, key: "staffHeadcount", section: "staff", icon: GraduationCap },
  ] as const;

  return <section className="container-main pb-8" aria-labelledby="home-statistics">
    <h2 id="home-statistics" className="mb-4 text-2xl font-extrabold">{t("hemisData")}</h2>
    <ul className="grid gap-3 sm:grid-cols-2">
      {stats.map(({ snapshot, key, section, icon: Icon }) => snapshot && <li key={section}>
        <Link href={`/analytics#${section}`} className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-xl border border-border bg-card p-4 hover:border-brand sm:p-6">
          <Icon aria-hidden className="mt-1 size-6 text-emerald-ink" />
          <div>
            <span className="block text-sm font-semibold">{t(key)}</span>
            <strong className="block text-3xl font-extrabold tabular-nums text-brand">{formatter.format(snapshot.total)}</strong>
            <time dateTime={snapshot.asOf} className="mt-1 block text-sm text-muted-foreground">{snapshotDate(snapshot.asOf, locale)}</time>
          </div>
          <ArrowUpRight aria-hidden className="size-5 text-brand" />
        </Link>
      </li>)}
    </ul>
  </section>;
}
