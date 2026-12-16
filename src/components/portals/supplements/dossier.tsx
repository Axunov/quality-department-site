"use client";

import { useTranslations } from "next-intl";
import { parseDocumentReturn, evidenceToken } from "@/lib/supplements/document-return";
import { Eye, FileCheck2, Inbox, Paperclip } from "lucide-react";
import { useEffect, useState } from "react";
import { academicYear, facultyRubric, maxFacultyScore } from "@/lib/supplements/faculty";
import type { Application, Inputs, Profile, Run } from "@/lib/supplements/workspace-types";
import type { Upload } from "@/lib/supplements/workspace-api";
import { WorkChecklist, SectionCards, type Criterion } from "@/app/[locale]/supplement-portal/document-checklist";
import { Button, Field, formString, handleForm } from "./form-parts";
import { ReviewDecisionPanel } from "./review";
import { EvidenceUploaderModal } from "./evidence-editor";
import { DossierSummaryCard } from "./DossierSummaryCard";
import { LiveAllowanceCalculator } from "./LiveAllowanceCalculator";
import { CaseTimeline } from "./case-timeline";
import { portalPath } from "@/lib/supplements/portal";
import { completionCopy } from "@/lib/supplements/completion-copy";
import { evaluationUi } from "@/lib/supplements/interface-copy";
import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";

function CaseFields({ locale, app }: { locale: SupplementLocale; app?: Application }) {
  const t = facultyCopy[locale];
  return <div className="evaluation-grid">
    <Field label={t.faculty}><input name="faculty" defaultValue={app?.faculty} minLength={2} maxLength={160} required /></Field>
    <Field label={t.position}><input name="position" defaultValue={app?.position} minLength={2} maxLength={160} required /></Field>
  </div>;
}

export function NewApplication({ locale, run, busy }: { locale: SupplementLocale; run: Run; busy: boolean }) {
  const t = getSupplementCopy(locale);
  return <form className="evaluation-stack" onSubmit={handleForm(data => run("create", {
    faculty:formString(data,"faculty"), position:formString(data,"position"),
  }))}>
    <h3>{t("newCase")} · {academicYear}</h3>
    <CaseFields locale={locale} />
    <Button primary disabled={busy}>{t("save")}</Button>
  </form>;
}

export function Dossier({ app, profile, people, locale, busy, run, upload, open, saveEvidence, onUnsaved, publicationNotes }: {
  publicationNotes:readonly string[]; app: Application; profile: Profile; people: Profile[]; locale: SupplementLocale; busy: boolean; run: Run; upload: Upload;
  open: (path: string, title: string) => void;
  onUnsaved: (dirty: boolean) => void;
  saveEvidence: (build: () => Promise<Inputs["evidence"]>) => Promise<boolean>;
}) {
  const c = getSupplementCopy(locale);
  const t = facultyCopy[locale];
  const ui = evaluationUi[locale];
  const upgrade=useTranslations("FacultyUpgrade");
  const [dirty, setDirty] = useState<ReadonlySet<string>>(() => new Set());
  const hasDirty = dirty.size > 0;
  useEffect(() => {
    if (!hasDirty) return;
    onUnsaved(true);
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", prevent);
    return () => { window.removeEventListener("beforeunload", prevent); onUnsaved(false); };
  }, [hasDirty,onUnsaved]);
  function flag(criterion: string, changed: boolean) {
    setDirty(previous => {
      if (previous.has(criterion) === changed) return previous;
      const next = new Set(previous);
      if (changed) next.add(criterion); else next.delete(criterion);
      return next;
    });
  }
  const owner = app.owner_id === profile.id;
  const editable = owner && (app.status === "draft" || app.status === "revision");
  const reviewing = !owner && app.status === "submitted" && (profile.role === "admin" || (profile.role === "expert" && app.experts.includes(profile.id)));
  const deciding = !owner && app.status === "reviewed" && app.can_finalize;
  if (app.approved_summary) return <article className="evaluation-item">
    <h3>{app.name} · {app.academic_year}</h3>
    <p className="portal-muted">{app.faculty} · {app.department} · {app.position}</p>
    <div className="evaluation-stack">
      <p><span className="ranking-tag">{c("approved")}</span></p>
      {app.total !== null && <div className="evaluation-metric"><strong>{app.total} / {maxFacultyScore}</strong><span>{t.total}</span></div>}
      {app.decision_ref && <p>{t.decisionRef} · {app.decision_ref}</p>}
    </div>
  </article>;
  if (app.can_claim) return <article className="evaluation-workspace-empty">
    <Inbox size={27} aria-hidden /><h3>{app.name}</h3>
    <p>{app.faculty} · {app.department} · {app.academic_year}</p>
    <p>{c("claimHelp")}</p>
    <Button primary disabled={busy} onClick={() => void run("claim",{id:app.id})}>{c("claimReview")}</Button>
  </article>;
  const completion = completionCopy[locale];
  const evidence = new Map(app.evidence.map(item => [item.criterion,item]));
  const completed = new Set(facultyRubric.filter(item => Boolean(evidence.get(item.id)?.note?.trim() || evidence.get(item.id)?.documents.length)).map(item=>item.id));
  const fileCount = app.evidence.reduce((sum, item) => sum + item.documents.length, 0);
  const returned=app.status==="revision" ? parseDocumentReturn(app.review_note) : null;
  function renderEvidence(item: Criterion) {
    const saved = evidence.get(item.id);
    return <>
      {returned?.criterion===item.id && <p className="ranking-notice"><strong>{upgrade("documentReturned")}</strong> {returned.comment}</p>}
      {reviewing && !saved && <p className="portal-muted">{t.empty}</p>}
      {app.scores && <p><strong>{app.scores[item.id]} / {item.max}</strong></p>}
      {saved?.note && !editable && <div className={reviewing ? "evaluation-evidence-note" : undefined}>
        {reviewing && <strong>{t.submittedNote}</strong>}
        <p className="evaluation-criterion-detail">{saved.note}</p>
      </div>}
      {!!saved?.documents.length && <div className="ranking-row">{saved.documents.map((path,index) =>
        <span className={`ranking-row ${returned?.criterion===item.id&&returned.file===evidenceToken(path)?"rounded-lg border border-destructive p-2":""}`} key={path}>
          <Button disabled={busy} onClick={() => open(path, `${item.id} · ${item.title[locale]} · ${index+1}`)}>
            <Eye size={16} aria-hidden />
            {t.viewFile} {index+1}
          </Button>
          {editable && <Button disabled={busy} onClick={() => void run("remove_file",{id:app.id,criterion:item.id,file:path})}>{t.removeFile} {index+1}</Button>}
        </span>)}</div>}
      {editable && saved?.note?.trim() && !saved.documents.length && <p className="portal-muted">{completion.noteOnly}</p>}
      {editable && <EvidenceUploaderModal locale={locale} publicationNotes={item.id==="7"?publicationNotes:undefined} savedNote={saved?.note ?? ""} attached={saved?.documents.length ?? 0} busy={busy}
        onDirty={changed => flag(item.id, changed)} save={(note, files) => saveEvidence(async () => {
          if (files.length + (saved?.documents.length ?? 0) > 5) throw new Error("fileError");
          return { id: app.id, criterion: item.id, note, files: files.length ? await upload(app,files) : [] };
        })} />}
    </>;
  }
  return <article className={`evaluation-item p-4 sm:p-5`}>
    <DossierSummaryCard app={app} locale={locale} />
    <div className="evaluation-stack">
      {app.review_note && <p className="ranking-notice">
        {returned?.criterion && <strong>{upgrade("documentReturned")} {returned.criterion} · </strong>}
        {app.review_ref && <strong>{app.review_ref} · </strong>}{returned?.comment ?? app.review_note}
      </p>}
      {owner && <LiveAllowanceCalculator locale={locale} official={app.total} covered={completed} />}
      {app.decision_ref && <div className="ranking-notice">
        <strong>{app.decision_ref}</strong>
        {app.decision_note && <p>{app.decision_note}</p>}
        {app.decision_by && <p>{t.decisionBy} {app.decision_by}</p>}
      </div>}
      {app.scores && <>
        {app.reviewer_name && <p>{c("reviewer")}: {app.reviewer_name}</p>}
        <div className="evaluation-metric"><strong>{app.total} / {maxFacultyScore}</strong><span>{t.total}</span></div>
        <SectionCards locale={locale} scores={app.scores} />
        {!!app.defense_bonus && <p>{t.defense}</p>}{!!app.award_bonus && <p>{t.award}</p>}
      </>}
      {editable && <>
        <details className="evaluation-item"><summary>{t.faculty} · {t.position}</summary>
          <form className="evaluation-stack" onSubmit={handleForm(data => run("case_details", {
            id:app.id,faculty:formString(data,"faculty"),position:formString(data,"position"),
          }))}>
            <CaseFields locale={locale} app={app} /><Button primary disabled={busy}>{c("save")}</Button>
          </form>
        </details>
        <div className="sticky top-[var(--portal-sticky-offset)] z-10 grid gap-3 rounded-xl border border-border bg-[var(--surface)] p-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <div className="flex items-center gap-2 text-sm"><FileCheck2 size={17} aria-hidden />{ui.sectionProgress}
              <strong className="ms-auto tabular-nums">{completed.size} / {facultyRubric.length}</strong></div>
            <progress className="h-2 w-full accent-[var(--accent)]" aria-label={ui.sectionProgress} value={completed.size} max={facultyRubric.length} />
          </div>
          <p className="flex items-center gap-2 text-sm"><Paperclip size={17} aria-hidden />{ui.documents}
            <strong className="ms-auto tabular-nums">{fileCount}</strong></p>
        </div>
        {hasDirty && <p className="ranking-notice" role="status">{ui.unsaved}</p>}
        <p className="portal-muted">{t.drafts} <a className="evaluation-text-link" href={portalPath(locale,"demo")} target="_blank" rel="noopener">{t.demo}</a></p>
      </>}
      {!owner && profile.role === "admin" && ["submitted","revision","reviewed"].includes(app.status) && <details className="evaluation-workspace-settings"><summary>{c("assign")}</summary><form className="evaluation-stack"
        onSubmit={handleForm(data => run("assign",{id:app.id,experts:data.getAll("expert").map(String)}))}>
        {people.filter(p => p.role === "expert" && p.active && p.id !== app.owner_id).map(p => <label key={p.id} className="evaluation-check">
          <input type="checkbox" name="expert" value={p.id} defaultChecked={app.experts.includes(p.id)} />{p.name}
        </label>)}
        <div className="ranking-row">
          <Button primary disabled={busy}>{c("save")}</Button>
          {!!app.experts.length && app.status !== "revision" && <Button disabled={busy}
            onClick={() => void run("release_review",{id:app.id})}>{c("releaseReview")}</Button>}
        </div>
      </form></details>}
      {!owner && profile.role === "admin" && ["approved","denied"].includes(app.status) && !app.booked_at &&
        <details className="evaluation-workspace-settings">
          <summary>{c("reopenReview")}</summary>
          <p className="portal-muted">{c("reopenReviewHelp")}</p>
          <form className="evaluation-stack" onSubmit={handleForm(data => run("reopen_review",{id:app.id,note:formString(data,"note")}))}>
            <Field label={c("reopenReason")}><textarea name="note" minLength={3} maxLength={2000} required /></Field>
            <Button disabled={busy}>{c("reopenReview")}</Button>
          </form>
        </details>}
      {deciding && <form id="faculty-final-decision" className="evaluation-review-actions" onSubmit={handleForm(data =>
        run(data.get("action") === "deny" ? "deny" : "approve",{id:app.id,ref:formString(data,"ref"),note:formString(data,"note")}))}>
        <h3>{t.finalDecision}</h3>
        <Field label={t.decisionRef}><input name="ref" minLength={2} maxLength={180} required /></Field>
        <Field label={c("comments")}><textarea name="note" minLength={3} maxLength={2000} required /></Field>
        <div className="ranking-row">
          <Button primary name="action" value="approve" disabled={busy}>{t.approve}</Button>
          <Button name="action" value="deny" disabled={busy}>{t.deny}</Button>
        </div>
      </form>}
      {reviewing
        ? <ReviewDecisionPanel app={app} locale={locale} run={run} busy={busy} renderEvidence={renderEvidence} onUnsaved={onUnsaved} />
        : <WorkChecklist locale={locale} completed={completed} renderItem={renderEvidence} />}
      {deciding && <a className="evaluation-text-link" href="#faculty-final-decision">{t.finalDecision}</a>}
      {editable && <>
        {completed.size < facultyRubric.length && <details className="evaluation-item">
          <summary>{completion.missing} · {facultyRubric.length - completed.size}</summary>
          <p className="portal-muted">{completion.optional}</p>
          <ul className="mt-2 list-disc ps-5 text-sm">
            {facultyRubric.filter(item=>!completed.has(item.id)).map(item=><li key={item.id}>{item.id} · {item.title[locale]}</li>)}
          </ul>
        </details>}
        {!app.evidence.length && <p className="portal-muted">{t.noEvidence}</p>}
        <Button primary disabled={busy || hasDirty || !app.evidence.length} onClick={() => void run("submit",{id:app.id})}>{c("submit")}</Button>
      </>}
      <CaseTimeline app={app} locale={locale} />
    </div>
  </article>;
}
