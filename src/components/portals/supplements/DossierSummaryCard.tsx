"use client";

import { useTranslations } from "next-intl";
import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import type { Application } from "@/lib/supplements/workspace-types";

export function DossierSummaryCard({ app, locale }: { app:Application; locale:SupplementLocale }) {
  const t=useTranslations("FacultyUpgrade");
  const c=getSupplementCopy(locale);
  const stages=["submitted","expertise","decision","payment"] as const;
  const stage=app.status==="draft"?-1:app.status==="submitted"||app.status==="revision"?1:
    app.status==="reviewed"||app.status==="denied"?2:3;
  const final=Boolean(app.booked_at||app.booked_ref);
  return <>
    <header className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      <div><h3 className="text-xl font-bold">{app.name}</h3><p className="portal-muted">{app.faculty} · {app.department} · {app.position}</p></div>
      <div className="ranking-row"><span className="ranking-tag">{app.academic_year}</span><span className="ranking-tag">{c(app.status)}</span></div>
    </header>
    <section className="rounded-xl border border-border bg-card p-3" aria-label={t("tracker")}>
      <h4 className="mb-2 text-sm font-bold">{t("tracker")}</h4>
      <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {stages.map((key,index)=><li key={key} aria-current={index===stage&&!final?"step":undefined}
          className={`rounded-md border px-2.5 py-2 text-sm ${index<=stage?"border-brand bg-secondary":"border-border bg-card"}`}>
          <span className="block font-semibold">{index+1}. {t(key)}</span>
          <span className="block text-xs text-muted-foreground">
            {index<stage || final ? t("finished") : index===stage ?
              app.status==="revision"||app.status==="denied" ? c(app.status) : t("inProgress") : t("waiting")}
          </span>
        </li>)}
      </ol>
    </section>
  </>;
}
