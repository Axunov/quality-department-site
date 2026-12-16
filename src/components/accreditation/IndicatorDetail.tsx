"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { SupabaseClient } from "@supabase/supabase-js";
import { accreditationUi } from "@/lib/accreditation/ui";
import type { ComplexIndicator } from "@/lib/accreditation/complexData";
import type { Locale } from "@/lib/accreditation/specialData";
import { DocumentPreview } from "@/components/portals/supplements/document-preview";
import type { RegistryState } from "./IndicatorRegistry";
import EmployeeEvidenceAssistant from "./EmployeeEvidenceAssistant";
import IndicatorCollaboration from "./IndicatorCollaboration";

const bucket = "accreditation-v3-evidence";
const maxBytes = 50 * 1024 * 1024;
const extensions = /\.(?:pdf|docx?|xlsx?|jpe?g|png|zip)$/i;
const sections = ["requirements","evidence","discussion","history"] as const;
type Evidence = { id: string; file_name: string; storage_path: string; version: number };
type History = { id: number; old_status:string|null; new_status:string|null; created_at:string };
type Review = { decision:string; comment:string; created_at:string };
type Details = { evidence: Evidence[]; history: History[]; reviews: Review[] };

export function IndicatorDetail({ item, state, client, locale, projectCode, access, writable, refresh }: {
  item: ComplexIndicator; state?: RegistryState; client: SupabaseClient; locale: Locale; projectCode:string;
  access: string | null; writable: boolean; refresh: () => void;
}) {
  const t = useTranslations("AccreditationUpgrade");
  const ui = accreditationUi[locale];
  const [section, setSection] = useState<typeof sections[number]>("requirements");
  const [details, setDetails] = useState<Details | null>(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<Evidence | null>(null);
  const id = state?.id;
  const status = state?.status ?? "draft";
  const progress = Number(state?.completion_percent ?? 0);
  const editable = writable && status !== "approved" && status !== "review";
  const labels: Record<string,string> = {approved:ui.approved,review:ui.review,revision:ui.revision,in_progress:ui.inProgress};
  const label = (value: string) => labels[value] ?? ui.notStarted;
  const getUrl = useCallback(async (path:string, download=false) => {
    const { data, error } = await client.storage.from(bucket).createSignedUrl(path, 60, download ? {download:true} : undefined);
    if (error || !data) throw Error("evidence");
    return data.signedUrl;
  }, [client]);

  useEffect(() => {
    if (!id || !access || section === "requirements" || section === "discussion") return;
    let active = true;
    async function load() {
      const [docs, reviews, history] = await Promise.all([
        client.from("accreditation_v3_documents").select("id,file_name,storage_path,version").eq("indicator_id",id).order("version"),
        client.from("accreditation_v3_reviews").select("decision,comment,created_at").eq("indicator_id",id).order("created_at",{ascending:false}).limit(100),
        client.from("accreditation_v3_history").select("id,old_status,new_status,created_at").eq("indicator_id",id).order("created_at",{ascending:false}).limit(100),
      ]);
      if (active) {
        setDetails({evidence:docs.data ?? [],reviews:reviews.data ?? [],history:history.data ?? []});
        setFailed(Boolean(docs.error || reviews.error || history.error));
      }
    }
    void load().catch(() => {if(active)setFailed(true);});
    return () => {active = false;};
  },[client,id,access,section,reload]);

  async function change(action: () => Promise<void>) {
    if (busy || !editable || !access || !id) return;
    setBusy(true); setNotice("");
    try { await action(); setNotice(t("saved")); } catch { setNotice(t("updateError")); }
    finally { setReload(v=>v+1); refresh(); setBusy(false); }
  }
  function upload(files: File[]) {
    if (!files.length || !id || !access || !details) return;
    if (files.some(file=>!file.size || file.size > maxBytes || !extensions.test(file.name))) {
      setNotice(t("fileRule"));
      return;
    }
    void change(async () => {
      let version = Math.max(0,...details.evidence.map(file=>file.version));
      // Start the draft update before uploading so the submission lock is respected.
      const update = await client.from("accreditation_v3_indicators").update({
        status:"in_progress", completion_percent:30, submitted_at:null, approved_at:null,
      }).eq("id", id).eq("responsible_user_id",access).in("status",["draft","in_progress","revision"]).select("id").maybeSingle();
      if (update.error || !update.data) throw Error("status");
      for (const file of files) {
        const extension = file.name.split(".").at(-1)?.toLowerCase();
        const path = `${access}/${projectCode}/${id}/v${++version}-${crypto.randomUUID()}-document.${extension}`;
        const stored = await client.storage.from(bucket).upload(path,file,{upsert:false});
        if (stored.error) throw stored.error;
        const added = await client.from("accreditation_v3_documents").insert({
          indicator_id:id, uploaded_by:access, file_name:file.name, storage_path:path, version, status:"in_progress",
        });
        if (added.error) {
          await client.storage.from(bucket).remove([path]);
          throw added.error;
        }
      }
    });
  }

  const date = new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"Asia/Tashkent"});
  return <article className="campus-card min-w-0">
    <header>
      <p className="text-sm font-bold text-brand">{item.code} · {label(status)}</p>
      <h3 className="mt-2 text-xl font-black leading-snug sm:text-2xl">{item.indicator}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{item.chapter}{state?.due_date && ` · ${state.due_date}`}</p>
      <div className="mt-3 flex items-center gap-3 text-sm">
        <progress value={progress} max={100} className="w-full accent-[var(--accent)]" aria-label={ui.readiness}/>
        <strong>{progress}%</strong>
      </div>
    </header>
    <div className="my-4 flex flex-wrap gap-2 border-y border-border py-3" role="group" aria-label={t("workspace")}>
      {sections.map(key=><button key={key} type="button" className="campus-filter" aria-pressed={key===section} onClick={()=>setSection(key)}>{t(key)}</button>)}
    </div>
    {section==="requirements" && <dl className="grid gap-3">
      {[[ui.criterion,item.criterion],[ui.evidence,item.evidence],[ui.responsible,item.responsible]].map(([title,value]) =>
        <div key={title} className="rounded-xl bg-secondary p-3"><dt className="font-bold">{title}</dt><dd className="mt-1 whitespace-pre-line text-sm">{value}</dd></div>)}
    </dl>}
    {section!=="requirements" && (!access || !id) && <p className="text-sm text-muted-foreground">{t("restricted")}</p>}
    {section==="evidence" && access && id && <>
      {!details && !failed && <p role="status">{t("loading")}</p>}
      {failed && <p role="alert" className="ranking-error">{t("dataError")}</p>}
      {details && <ul className="grid gap-2">
        {details.evidence.map(file => <li key={file.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2">
          <span className="min-w-0 flex-1 wrap-anywhere text-sm">{file.file_name} · v{file.version}</span>
          {/\.(pdf|docx|jpg|jpeg|png)$/i.test(file.file_name) && <button type="button" className="campus-filter" onClick={()=>setPreview(file)}>{t("preview")}</button>}
          <button type="button" className="campus-filter" onClick={() => void getUrl(file.storage_path,true).then(url=>{
            const link=document.createElement("a");link.href=url;link.rel="noreferrer";link.click();
          }).catch(()=>setNotice(t("dataError")))}>{t("download")}</button>
          {editable && <button type="button" className="campus-filter" disabled={busy} onClick={() => void change(async ()=>{
            const deleted=await client.storage.from(bucket).remove([file.storage_path]);
            if(deleted.error || !deleted.data?.length) throw Error("storage");
            const {error}=await client.from("accreditation_v3_documents").delete().eq("id",file.id);
            if(error) throw error;
          })}>{t("remove")}</button>}
        </li>)}
        {!details.evidence.length && <li className="text-sm text-muted-foreground">{t("empty")}</li>}
      </ul>}
      {writable && details && <EmployeeEvidenceAssistant locale={locale} indicatorId={id}
        hasFile={details.evidence.length>0} onChecklist={setChecked} />}
      {editable && details && <div className="mt-3 flex flex-wrap gap-2">
        <label className="campus-filter cursor-pointer focus-within:outline">
          {t("upload")}<input aria-label={t("upload")} className="sr-only" type="file" multiple disabled={busy}
            accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.zip"
            onChange={event=>{upload(Array.from(event.target.files ?? []));event.target.value="";}} />
        </label>
        <button type="button" className="campus-filter font-bold" disabled={busy || !checked || !details.evidence.length}
          onClick={()=>void change(async()=>{
            const result=await client.from("accreditation_v3_indicators").update({
              status:"review",completion_percent:60,submitted_at:new Date().toISOString(),
            }).eq("id",id).eq("responsible_user_id",access).in("status",["draft","in_progress","revision"]).select("id").maybeSingle();
            if(result.error || !result.data) throw Error("status");
          })}>{t("sendReview")}</button>
      </div>}
      {notice && <p role="status" className="mt-3 text-sm">{notice}</p>}
    </>}
    {section==="discussion" && id && access && <IndicatorCollaboration locale={locale} indicatorId={id} assigneeId={state?.responsible_user_id ?? null} />}
    {section==="history" && id && access && <>
      {failed && <p role="alert" className="ranking-error">{t("dataError")}</p>}
      {!details && !failed && <p role="status">{t("loading")}</p>}
      {details && <ul className="grid gap-2">
        {details.reviews.map((entry,i)=><li key={`review-${entry.created_at}-${i}`} className="rounded-lg border border-border p-3">
          <time dateTime={entry.created_at}>{date.format(new Date(entry.created_at))}</time>
          <p className="font-semibold">{label(entry.decision)}</p><p className="whitespace-pre-wrap text-sm">{entry.comment}</p>
        </li>)}
        {details.history.map(entry=><li key={entry.id} className="rounded-lg border border-border p-3 text-sm">
          <time dateTime={entry.created_at}>{date.format(new Date(entry.created_at))}</time> · {label(entry.old_status ?? "draft")} → {label(entry.new_status ?? "draft")}
        </li>)}
        {!details.reviews.length && !details.history.length && <li>{t("empty")}</li>}
      </ul>}
    </>}
    {preview && <DocumentPreview key={preview.id} file={preview.storage_path} title={preview.file_name}
      locale={locale} getUrl={getUrl} onClose={()=>setPreview(null)} />}
  </article>;
}
