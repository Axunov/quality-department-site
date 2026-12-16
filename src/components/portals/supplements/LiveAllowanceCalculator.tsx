"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { allowedScoreChoices, facultyRubric, maxFacultyScore, totalFacultyScore, type Scores } from "@/lib/supplements/faculty";
import { degreeCap, estimate, supplementCriteria, type Degree, type EvidenceInput } from "@/lib/supplements/calculation";
import type { SupplementLocale } from "@/lib/supplements/copy";
import { Field, Button } from "./form-parts";

export function LiveAllowanceCalculator({ locale, covered, official }: {
  locale:SupplementLocale; covered:ReadonlySet<string>; official:number|null;
}) {
  const t=useTranslations("FacultyUpgrade");
  const [entered,setEntered]=useState<Scores>({});
  const [defense,setDefense]=useState(false);
  const [award,setAward]=useState(false);
  const [degree,setDegree]=useState<Degree>("phd");
  const [lines,setLines]=useState<(EvidenceInput & {id:number})[]>([]);
  const [rule,setRule]=useState(supplementCriteria[0].id);
  const [authors,setAuthors]=useState(1);
  const [next,setNext]=useState(0);
  const numeric=new Intl.NumberFormat(locale,{maximumFractionDigits:2});
  const verified=Object.fromEntries(Object.entries(entered).filter(([id])=>covered.has(id)));
  const current=official ?? totalFacultyScore(verified,defense&&covered.has("10"),award&&covered.has("15"));
  const selected=supplementCriteria.find(item=>item.id===rule);
  const forecast=estimate(degree,lines);
  const cap=degreeCap[degree];

  return <details className="evaluation-item">
    <summary>{t("calculator")}</summary>
    <div className="mt-3 grid gap-4 xl:grid-cols-2">
      <section className="rounded-lg border border-border p-3">
        <h4>{t(official===null?"selfScore":"officialScore")}</h4>
        <p className="mt-1 text-2xl font-bold text-brand tabular-nums" aria-live="polite">{numeric.format(current)} / {maxFacultyScore}</p>
        <progress className="w-full accent-[var(--accent)]" aria-label={t("scoreProgress")} value={current} max={maxFacultyScore}/>
        <p className="portal-muted">{t("remaining",{points:numeric.format(Math.max(0,maxFacultyScore-current))})}</p>
        {official===null && <>
          <p className="portal-muted">{t("scoreHelp")}</p>
          <div className="mt-2 grid max-h-80 gap-2 overflow-y-auto p-1">
            {facultyRubric.map(item=>{
              const update=(value:number)=>setEntered(previous=>({...previous,[item.id]:Math.min(item.max,Math.max(0,value||0))}));
              const choices=allowedScoreChoices[item.id];
              return <Field label={`${item.id} · ${item.title[locale]} (${item.max})`} key={item.id}>
                {choices ? <select disabled={!covered.has(item.id)} value={entered[item.id] ?? 0} onChange={event=>update(Number(event.target.value))}>
                  {choices.map(value=><option key={value}>{value}</option>)}</select> :
                  <input type="number" min={0} max={item.max} step="0.01" disabled={!covered.has(item.id)}
                    value={entered[item.id] ?? ""} onChange={event=>update(event.target.valueAsNumber)}/>}
                {!covered.has(item.id)&&<span className="text-xs text-muted-foreground">{t("missing")}</span>}
              </Field>;
            })}
          </div>
          <label className="mt-3 flex gap-2 text-sm"><input type="checkbox" disabled={!covered.has("10")} checked={defense&&covered.has("10")} onChange={e=>setDefense(e.target.checked)}/>{t("defense")}</label>
          <label className="mt-2 flex gap-2 text-sm"><input type="checkbox" disabled={!covered.has("15")} checked={award&&covered.has("15")} onChange={e=>setAward(e.target.checked)}/>{t("award")}</label>
        </>}
      </section>
      <section className="rounded-lg border border-border p-3">
        <h4>{t("allowance")}</h4>
        <p className="portal-muted">{t("allowanceHelp")}</p>
        <div className="mt-2 grid gap-2">
          <Field label={t("degree")}><select value={degree} onChange={event=>setDegree(event.target.value==="dsc"?"dsc":"phd")}>
            <option value="phd">PhD</option><option value="dsc">DSc</option>
          </select></Field>
          <Field label={t("activity")}><select value={rule} onChange={event=>{setRule(event.target.value);setAuthors(1);}}>
            {supplementCriteria.map(item=><option key={item.id} value={item.id}>{item.label[locale]}</option>)}
          </select></Field>
          {selected?.shared&&<Field label={t("authors")}><input type="number" min={1} max={200} value={authors||""} onChange={event=>setAuthors(event.target.valueAsNumber||0)}/></Field>}
          <Button disabled={!Number.isInteger(authors)||authors<1||authors>200||lines.length>=100||Boolean(selected?.fixed&&lines.some(entry=>entry.criterion===rule))}
            onClick={()=>{setLines(old=>[...old,{id:next,criterion:rule,authors}]);setNext(next+1);}}>{t("addActivity")}</Button>
        </div>
        <ul className="mt-2 grid max-h-40 gap-2 overflow-y-auto">
          {lines.map(line=><li key={line.id} className="flex items-start justify-between gap-2 text-sm">
            <span>{supplementCriteria.find(item=>item.id===line.criterion)?.label[locale]}</span>
            <button type="button" className="shrink-0 underline" onClick={()=>setLines(old=>old.filter(item=>item.id!==line.id))}>{t("remove")}</button>
          </li>)}
        </ul>
        <p aria-live="polite" className="mt-3 font-bold tabular-nums">{t("totalForecast")} {numeric.format(forecast.combined)}% / {cap}%</p>
        <progress aria-label={t("allowanceProgress")} value={forecast.combined} max={cap} className="w-full accent-[var(--accent)]"/>
        <p className="portal-muted">{t("monthly")} {numeric.format(forecast.monthly)}% · {t("oneTime")} {numeric.format(forecast.oneTime)}%</p>
      </section>
    </div>
  </details>;
}
