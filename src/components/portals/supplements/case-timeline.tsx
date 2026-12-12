import { getSupplementCopy, type CopyKey, type SupplementLocale } from "@/lib/supplements/copy";
import { evaluationUi } from "@/lib/supplements/interface-copy";
import type { Application } from "@/lib/supplements/workspace-types";
import { formatDate } from "./form-parts";

const actions: Record<string, CopyKey> = {
  create:"create", claim:"claimReview", reopen_review:"reopenReview", release_review:"releaseReview",
  save_review:"reviewDraftSaved", evidence:"attach", remove_file:"remove_evidence", submit:"submitted",
  assign:"assign", review:"reviewed", revision:"revision", approve:"approved", deny:"denied", book:"booked", case_details:"profile_case",
};

export function CaseTimeline({ app, locale }: { app: Application; locale: SupplementLocale }) {
  const c = getSupplementCopy(locale);
  return <section className="rounded-xl border border-border p-4">
    <h3>{c("history")}</h3>
    {app.history.length === 0 ? <p className="text-sm text-[var(--muted)]">{evaluationUi[locale].emptyHistory}</p> :
      <ol className="ms-2 mt-3 grid list-none gap-4 border-s border-border ps-5">
        {[...app.history].reverse().map((entry,index) => <li key={index} className="relative">
          <span aria-hidden className="absolute -start-[1.54rem] top-1.5 size-2.5 rounded-full bg-[var(--accent)] ring-2 ring-[var(--surface)]" />
          <time dateTime={entry.created_at} className="text-sm text-[var(--muted)]">{formatDate(entry.created_at,locale)}</time>
          <p className="font-semibold">{actions[entry.action] ? c(actions[entry.action]) : entry.action}
            {entry.previous_decision_ref && ` · ${entry.previous_decision_ref}`}</p>
        </li>)}
      </ol>}
  </section>;
}
