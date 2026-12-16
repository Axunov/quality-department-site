"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ComplexIndicator } from "@/lib/accreditation/complexData";

export function SelfAssessmentExport({ client, project, user, indicators }: {
  client:SupabaseClient; project:string; user:string; indicators: ReadonlyMap<string,ComplexIndicator>;
}) {
  const t=useTranslations("AccreditationUpgrade");
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  async function prepare() {
    setBusy(true);setFailed(false);
    try {
      const projectRow=await client.from("accreditation_v3_projects").select("id").eq("code",project).single();
      if(projectRow.error) throw projectRow.error;
      const {data,error}=await client.from("accreditation_v3_indicators").select("code,response_text,completion_percent,due_date")
        .eq("project_id",projectRow.data.id).eq("responsible_user_id",user).order("code");
      if(error || !data.length)throw Error("export");
      const {zipSync,strToU8}=await import("fflate");
      const entries:Record<string,Uint8Array>={};
      for(const row of data) {
        const item=indicators.get(row.code);
        if(!item) continue;
        const name = item.code.replace(/[^0-9A-Za-z._-]/g,"_");
        entries[`${name}.txt`]=strToU8([
          `${item.code}  ${item.indicator}`,item.chapter,item.criterion,item.responsible,
          item.evidence,row.due_date ?? "",`${row.completion_percent}%`,row.response_text?.trim() || t("empty"),
        ].join("\n\n"));
      }
      if(!Object.keys(entries).length)throw Error("export");
      const binary=zipSync(entries,{level:3});
      const url=URL.createObjectURL(new Blob([new Uint8Array(binary)],{type:"application/zip"}));
      const link=document.createElement("a");link.href=url;link.download=`self-assessment-${project}.zip`;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),3000);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }
  return <div>
    <button type="button" className="campus-filter" disabled={busy} onClick={()=>void prepare()}>{busy?t("loading"):t("export")}</button>
    {failed && <p role="alert" className="mt-2 text-sm">{t("exportError")}</p>}
  </div>;
}
