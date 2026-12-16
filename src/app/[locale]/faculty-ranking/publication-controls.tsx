"use client";

import { useId, useRef } from "react";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import type { rankingCopy } from "@/lib/faculty-ranking/copy";

type Props = {
  t: typeof rankingCopy.ru | typeof rankingCopy.uz | typeof rankingCopy.en;
  period: { label: string; published_at: string | null; hidden_at?: string | null; publication_ref: string | null; methodology_ref: string | null };
  busy: boolean;
  scored: number;
  onHide: () => void;
  onPublish: (reference: string) => void;
  onDelete: () => void;
};

export function PublicationControls({ t, period, busy, scored, onHide, onPublish, onDelete }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const published = Boolean(period.published_at);
  const canPublish = Boolean(period.methodology_ref && scored);
  return (
    <section className="portal-panel" aria-labelledby={id}>
      <div className="ranking-table-header">
        <h2 id={id}>{t.publicationControls}</h2>
        <span className="ranking-tag">{published ? t.published : period.hidden_at ? t.hidden : t.draft}</span>
      </div>
      {published ? <>
        <p>{t.visibleHelp}</p>
        <button type="button" className="ranking-button" onClick={onHide} disabled={busy}><EyeOff size={17} aria-hidden />{t.hide}</button>
      </> : <>
        {period.hidden_at && <p>{t.hiddenHelp}</p>}
        {!canPublish && <p className="portal-muted">{t.publicationRequirements}</p>}
        <form key={period.publication_ref ?? ""} className="ranking-row" onSubmit={event => {
          event.preventDefault();
          onPublish(String(new FormData(event.currentTarget).get("reference") ?? "").trim());
        }}>
          <label className="portal-field">{t.publishRef}
            <input name="reference" required minLength={2} maxLength={250} defaultValue={period.publication_ref ?? ""} />
          </label>
          <button type="submit" className="portal-primary" disabled={busy || !canPublish}>
            <Eye size={17} aria-hidden />{period.hidden_at ? t.republish : t.publish}
          </button>
        </form>
      </>}
      <div className="mt-2 border-t border-border pt-3">
        <button type="button" className="ranking-button" onClick={() => dialog.current?.showModal()} disabled={busy}>
          <Trash2 size={17} aria-hidden />{t.deletePeriod}
        </button>
      </div>
      <dialog ref={dialog} aria-labelledby={id + "-delete"} className="fixed inset-0 m-auto w-[min(28rem,calc(100%-2rem))] max-w-none rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl backdrop:bg-black/55">
        <h3 id={id + "-delete"} className="text-xl font-semibold">{t.deletePeriod}</h3>
        <p className="mt-3 font-semibold">{period.label}</p>
        <p className="mt-2 text-muted-foreground">{t.deleteWarning}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" autoFocus className="ranking-button" onClick={() => dialog.current?.close()}>{t.cancel}</button>
          <button type="button" className="inline-flex min-h-10 items-center gap-2 rounded-md bg-red-700 px-4 font-semibold text-white hover:bg-red-800"
            onClick={() => { dialog.current?.close(); onDelete(); }} disabled={busy}>
            <Trash2 size={17} aria-hidden />{t.deletePeriod}
          </button>
        </div>
      </dialog>
    </section>
  );
}
