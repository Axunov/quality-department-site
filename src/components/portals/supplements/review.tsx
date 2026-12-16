"use client";

import { useTranslations } from "next-intl";
import { documentReturnNote, evidenceToken } from "@/lib/supplements/document-return";
import { useEffect, useState, type ReactNode } from "react";
import { allowedScoreChoices, facultyRubric, facultyBreakdown, maxFacultyScore, totalFacultyScore, type Scores } from "@/lib/supplements/faculty";
import { emptyReview, type Application, type ReviewDraft, type Run } from "@/lib/supplements/workspace-types";
import { CriterionChecklist, type Criterion } from "@/app/[locale]/supplement-portal/document-checklist";
import { Button, Field, formatDate, handleForm } from "./form-parts";
import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import { completionCopy } from "@/lib/supplements/completion-copy";
import { evaluationUi } from "@/lib/supplements/interface-copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";

export function ReviewDecisionPanel({ app, locale, run, busy, renderEvidence, onUnsaved }: {
  app: Application; locale: SupplementLocale; run: Run; busy: boolean;
  onUnsaved: (dirty: boolean) => void;
  renderEvidence: (item: Criterion) => ReactNode;
}) {
  const upgrade=useTranslations("FacultyUpgrade");
  const [documentTarget,setDocumentTarget]=useState("");
  const t = facultyCopy[locale];
  const c = getSupplementCopy(locale);
  const [edits,setEdits] = useState<{ version: number; draft: ReviewDraft } | null>(null);
  const dirty = edits !== null;
  useEffect(() => {
    onUnsaved(dirty);
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", protect);
    return () => { window.removeEventListener("beforeunload", protect); onUnsaved(false); };
  }, [dirty, onUnsaved]);
  const incoming = app.review_draft ?? emptyReview;
  const draft = edits?.draft ?? incoming;
  const liveVersion = app.review_version ?? 0;
  const version = edits?.version ?? liveVersion;
  const stale = version !== liveVersion;
  function changeDraft(changes: Partial<ReviewDraft>) {
    setEdits(previous => ({version:previous?.version ?? liveVersion, draft:{...(previous?.draft ?? incoming), ...changes}}));
  }
  const {scores,breakdown:parts,survey:useSurvey} = draft;
  const defense = draft.defense_bonus === 3;
  const award = draft.award_bonus === 4;
  const sum = (keys: readonly {id: string}[]) =>
    Math.round(keys.reduce((total,part) => total+(parts[part.id] ?? 0),0)*100)/100;
  const totals: Scores = {...scores, "1.2":useSurvey ? sum(facultyBreakdown.teaching_survey) : parts.register ?? 0,
    "3":sum(facultyBreakdown.outreach),"7":sum(facultyBreakdown.publications)};
  const total = totalFacultyScore(totals,defense,award);
  const changePart = (id: string, value: string) => changeDraft({breakdown:{...parts,[id]:Number(value)}});
  const evidence = new Set(app.evidence.filter(entry => entry.note?.trim() || entry.documents.length).map(entry => entry.criterion));
  const labels = completionCopy[locale];
  // The shared draft preserves the numeric breakdown. Keep explicit decisions
  // here so that a confirmed zero is distinguishable from an untouched score.
  const decisionKey = (id: string) => `reviewed:${id}`;
  const decided = (id: string) => (parts[decisionKey(id)] ?? ((totals[id] ?? 0) > 0 ? 1 : 0)) === 1;
  const pending = facultyRubric.filter(item => evidence.has(item.id) && !decided(item.id));
  const breakdownFor = (action: FormDataEntryValue | null) => action === "save_review" ? parts :
    Object.fromEntries(Object.entries(parts).filter(([key]) => !key.startsWith("reviewed:")));
  function renderDecision(item: Criterion) {
    return <label className="evaluation-check">
      <input type="checkbox" checked={decided(item.id)} disabled={!evidence.has(item.id) || busy}
        onChange={event => changeDraft({ breakdown: { ...parts, [decisionKey(item.id)]: event.target.checked ? 1 : 0 } })} />
      {labels.checked}
    </label>;
  }
  function renderScore(item: Criterion) {
    const supported = evidence.has(item.id);
    const breakdown = item.id === "1.2" ? facultyBreakdown.teaching_survey
      : item.id === "3" ? facultyBreakdown.outreach : item.id === "7" ? facultyBreakdown.publications : null;
    if (breakdown) return <><fieldset className="evaluation-review-breakdown" disabled={!supported || busy}>
      <legend>{t.score}</legend>
      {item.id === "1.2" && <Field label={t.scoreSource}><select value={useSurvey ? "yes" : "no"}
        onChange={e => changeDraft({survey:e.target.value === "yes"})}>
        <option value="yes">{t.surveyYes}</option><option value="no">{t.surveyNo}</option>
      </select></Field>}
      {item.id === "1.2" && !useSurvey ? <Field label={t.score}>
        <select value={parts.register ?? 0} onChange={e => changePart("register",e.target.value)}>
          {[0,2,5,7].map(n => <option key={n}>{n}</option>)}
        </select>
      </Field> : breakdown.map(part => <Field key={part.id} label={part.label[locale]}>
        {item.id === "3" ? <select value={parts[part.id] ?? 0} onChange={e => changePart(part.id,e.target.value)}>
          <option>0</option><option>{part.max}</option>
        </select> : <input type="number" min={0} max={part.max} step="0.01" value={parts[part.id] ?? 0}
          onChange={e => changePart(part.id,e.target.value)} />}
      </Field>)}
    </fieldset>{supported && renderDecision(item)}</>;
    const choices = allowedScoreChoices[item.id];
    const update = (value: string) => changeDraft({scores:{...scores,[item.id]:Number(value)}});
    return <>
      <Field label={`${t.score} · 0–${item.max}`}>
        {choices ? <select value={scores[item.id] ?? 0} disabled={!supported || busy} onChange={e => update(e.target.value)}>
          {choices.map(score => <option key={score}>{score}</option>)}
        </select> : <input type="number" min={0} max={item.max} step="0.01" disabled={!supported || busy}
          value={scores[item.id] ?? 0} onChange={e => update(e.target.value)} />}
      </Field>
      {item.id === "10" && <label className="evaluation-check">
        <input type="checkbox" checked={defense} disabled={!supported || busy} onChange={e => changeDraft({defense_bonus:e.target.checked ? 3 : 0})} />{t.defense}
      </label>}
      {supported && renderDecision(item)}
      {item.id === "15" && <label className="evaluation-check">
        <input type="checkbox" checked={award} disabled={!supported || busy} onChange={e => changeDraft({award_bonus:e.target.checked ? 4 : 0})} />{t.award}
      </label>}
    </>;
  }
  return <form className="evaluation-review-form" onInvalidCapture={event => {
    if (event.target instanceof HTMLElement) {
      for (let details = event.target.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
        details.open = true;
      }
    }
  }} onSubmit={handleForm(data => {
    if (stale) return;
    const info = { id:app.id,ref:draft.ref,note:draft.note,version };
    const action = data.get("action");
    return action === "revision" ? run("revision",{...info,note:documentReturnNote(documentTarget,draft.note)}) : run(action === "save_review" ? "save_review" : "review",{
      ...info,scores:Object.fromEntries(facultyRubric.map(item => [item.id,totals[item.id] ?? 0])),
      breakdown:breakdownFor(action), survey:useSurvey, defense_bonus:defense ? 3 : 0, award_bonus:award ? 4 : 0,
    });
  })}>
    {app.review_draft?.updated_at && <p className="ranking-notice">
      {c("reviewDraftSaved")} · {app.review_draft.editor} · {formatDate(app.review_draft.updated_at,locale)}
    </p>}
    {dirty && !stale && <p className="portal-muted" role="status">{evaluationUi[locale].unsaved}</p>}
    {stale && <div className="ranking-notice">{c("stale_review")}
      <div><Button disabled={busy} onClick={() => setEdits(null)}>{c("loadReviewDraft")}</Button></div>
    </div>}
    <div className="evaluation-review-total" role="status">
      <span>{t.total}</span><strong>{total} <span>/ {maxFacultyScore}</span></strong>
    </div>
    {pending.length > 0 ? <details className="ranking-notice" open>
      <summary>{labels.pending} · {pending.length}</summary>
      <ul className="mt-2 list-disc ps-5 text-sm">{pending.map(item=><li key={item.id}>{item.id} · {item.title[locale]}</li>)}</ul>
    </details> : evidence.size > 0 && <p className="portal-muted">{labels.ready}</p>}
    <CriterionChecklist locale={locale} renderItem={renderEvidence} review={{
      scores:totals, renderScore, firstCriterion:pending[0]?.id ?? facultyRubric.find(item => evidence.has(item.id))?.id,
    }} />
    <div className="evaluation-review-actions">
      <Field label={t.ref}><input name="ref" maxLength={180} value={draft.ref} onChange={e => changeDraft({ref:e.target.value})} /></Field>
      <Field label={upgrade("returnTarget")}><select value={documentTarget} onChange={event=>setDocumentTarget(event.target.value)}>
        <option value="">{upgrade("entireCase")}</option>
        {app.evidence.flatMap(entry=>entry.documents.map((path,index)=><option key={path} value={`${entry.criterion}:${evidenceToken(path)}`}>
          {entry.criterion} · {facultyRubric.find(item=>item.id===entry.criterion)?.title[locale]} · {t.viewFile} {index+1}
        </option>))}
      </select></Field>
      <Field label={c("comments")}><textarea name="note" maxLength={2000} value={draft.note} onChange={e => changeDraft({note:e.target.value})} /></Field>
      <div className="ranking-row">
        <Button primary name="action" value="review" disabled={busy || stale}>{t.conclusion}</Button>
        <Button primary name="action" value="save_review" disabled={busy || stale}>{c("saveReviewDraft")}</Button>
        <Button name="action" value="revision" disabled={busy || stale || draft.note.trim().length<3 || documentReturnNote(documentTarget,draft.note).length>2000}>{c("returnCase")}</Button>
      </div>
    </div>
  </form>;
}
