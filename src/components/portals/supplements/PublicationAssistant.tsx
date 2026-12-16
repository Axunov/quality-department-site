"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { hasDoi, normalizeDoi, normalizeIssn, validDoi, validIssn } from "@/lib/supplements/publications";
import { Button, Field } from "./form-parts";

export function PublicationAssistant({ notes, onInsert }: { notes: readonly string[]; onInsert:(citation:string)=>void }) {
  const t=useTranslations("FacultyUpgrade");
  const [fields,setFields]=useState({author:"",year:"",title:"",journal:"",edition:"",pages:"",doi:"",issn:""});
  const [format,setFormat]=useState<"gost"|"apa">("gost");
  const doi=normalizeDoi(fields.doi), issn=normalizeIssn(fields.issn);
  const doiError=!!doi&&!validDoi(doi), issnError=!!issn&&!validIssn(issn), duplicate=!!doi&&!doiError&&hasDoi(notes,doi);
  const {author,year,title,journal,edition,pages}=Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,value.trim()]));
  const core=author&&/^(?:19|20)\d{2}$/.test(year)&&title&&journal;
  const doiLink=doi?`https://doi.org/${doi}`:"";
  const issnText=issn?`ISSN ${issn.slice(0,4)}-${issn.slice(4)}`:"";
  const citation=format==="apa"
    ? [`${author} (${year}). ${title}. ${journal}${edition?", "+edition:""}${pages?", "+pages:""}.`,doiLink,issnText].filter(Boolean).join(" ")
    : [`${author}. ${title} // ${journal}.`,[year,edition,pages].filter(Boolean).join(" · ")+".",doiLink,issnText].filter(Boolean).join(" ");
  return <details className="rounded-xl border border-border bg-secondary p-3">
    <summary className="cursor-pointer font-bold">{t("publicationAssistant")}</summary>
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {(["author","year","title","journal","edition","pages","doi","issn"] as const).map(key=><Field key={key} label={t(key)}>
        <input value={fields[key]} inputMode={key==="year"?"numeric":undefined} maxLength={key==="year"?4:key==="issn"?12:200}
          onChange={e=>setFields(old=>({...old,[key]:e.target.value}))} aria-invalid={key==="doi"?doiError:key==="issn"?issnError:undefined}/>
      </Field>)}
      <Field label={t("format")}><select value={format} onChange={event=>setFormat(event.target.value==="apa"?"apa":"gost")}>
        <option value="gost">{t("gost")}</option><option value="apa">APA</option>
      </select></Field>
    </div>
    {doiError&&<p role="status" className="text-sm text-destructive">{t("doiError")}</p>}
    {issnError&&<p role="status" className="text-sm text-destructive">{t("issnError")}</p>}
    {duplicate&&<p role="status" className="text-sm font-bold text-brand">{t("duplicate")}</p>}
    {core&&!doiError&&!issnError&&<p className="my-2 wrap-anywhere rounded-lg bg-card p-2 text-sm">{citation}</p>}
    <div className="mt-2"><Button disabled={!core||doiError||issnError||duplicate} onClick={()=>onInsert(citation)}>{t("insert")}</Button></div>
  </details>;
}
