"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { allowedScoreChoices, facultyRubric, maxFacultyScore, totalFacultyScore, type Scores } from "@/lib/supplements/faculty";
import type { SupplementLocale } from "@/lib/supplements/copy";
import { Field } from "./form-parts";

export function LiveScoreCalculator({ locale, covered, official }: {
  locale:SupplementLocale; covered:ReadonlySet<string>; official:number|null;
}) {
  const t=useTranslations("FacultyUpgrade");
  const [entered,setEntered]=useState<Scores>({});
  const [defense,setDefense]=useState(false);
  const [award,setAward]=useState(false);
  const numeric=new Intl.NumberFormat(locale,{maximumFractionDigits:2});
  const verified=Object.fromEntries(Object.entries(entered).filter(([id])=>covered.has(id)));
  const current=official ?? totalFacultyScore(verified,defense&&covered.has("10"),award&&covered.has("15"));
  return <details className="evaluation-item">
    <summary>{t("calculator")}</summary>
    <div className="mt-3 grid gap-4">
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
    </div>
  </details>;
}
