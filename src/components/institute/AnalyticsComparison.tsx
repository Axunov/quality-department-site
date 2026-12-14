"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { analyticsCopy, instituteNumberLocale, snapshotDate, type Language } from "@/lib/institute/copy";
import { compareSnapshots } from "@/lib/institute/snapshotComparison";
import type { SnapshotSummary } from "@/lib/institute/types";
import { rankingCsv } from "@/lib/faculty-ranking/csv";
import { AreaTrend } from "./AreaTrend";

const copy = {
  ru:{title:"Сравнить срезы HEMIS", dataset:"Набор данных", recent:"Более поздний срез", previous:"Срез для сравнения", summary:"Численность", change:"Изменение", export:"Скачать сводку CSV", missing:"Для этого набора пока нет двух сопоставимых срезов."},
  uz:{title:"HEMIS hisobotlarini taqqoslash", dataset:"Ma’lumotlar to‘plami", recent:"Keyingi hisobot", previous:"Taqqoslash uchun hisobot", summary:"Soni", change:"O‘zgarish", export:"CSV hisobotini yuklab olish", missing:"Hozircha ikkita taqqoslanadigan hisobot mavjud emas."},
  en:{title:"Compare HEMIS snapshots", dataset:"Dataset", recent:"Later snapshot", previous:"Earlier snapshot", summary:"Headcount", change:"Change", export:"Download summary CSV", missing:"Two comparable snapshots are not available for this dataset yet."},
};

export function AnalyticsComparison({rows, lang}: {rows: SnapshotSummary[]; lang: Language}) {
  const t = copy[lang], labels = analyticsCopy[lang], numericLocale = instituteNumberLocale(lang);
  const [choice, setChoice] = useState<{ kind:"students"|"staff"; recent:string; previous:string }>(
    { kind: rows.some(row=>row.kind === "students")?"students":"staff", recent:"", previous:"" },
  );
  const options = rows.filter(row=> row.kind === choice.kind);
  const recent = options.find(row=>row.id===choice.recent) ?? options[0];
  const earlier = recent ? options.filter(row=>compareSnapshots(recent, row) !== null) : [];
  const previous = earlier.find(row=>row.id===choice.previous) ?? earlier[0];
  const result = recent && previous ? compareSnapshots(recent, previous) : null;
  const number = new Intl.NumberFormat(numericLocale);
  const difference = new Intl.NumberFormat(numericLocale,{ signDisplay:"exceptZero" });
  const rate = new Intl.NumberFormat(numericLocale,{ style:"percent", maximumFractionDigits:1, signDisplay:"exceptZero" });
  const dataset = choice.kind === "students" ? labels.students : labels.staff;

  function download() {
    if (!result) return;
    const csv = rankingCsv([
      [t.dataset, labels.date, t.summary],
      [dataset, result.previousDate, result.previousTotal],
      [dataset, result.currentDate, result.currentTotal],
      [t.change, "", result.change],
    ]);
    const url = URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = `hemis-${choice.kind}-${result.previousDate}-${result.currentDate}.csv`;
    link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  return <section className="campus-card mt-6" id="compare-hemis">
    <h2 className="text-xl font-bold">{t.title}</h2>
    <div className="mt-3 grid gap-3 sm:grid-cols-3">
      <label className="grid gap-1 text-sm font-semibold">{t.dataset}
        <select className="campus-filter" value={choice.kind} onChange={event=>setChoice({
          kind:event.target.value==="staff"?"staff":"students",recent:"",previous:"",
        })}>
          <option value="students">{labels.students}</option><option value="staff">{labels.staff}</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">{t.recent}
        <select className="campus-filter" value={recent?.id??""} disabled={!recent} onChange={event=>setChoice({...choice,recent:event.target.value,previous:""})}>
          {options.map(row=><option key={row.id} value={row.id}>{snapshotDate(row.asOf,lang)}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">{t.previous}
        <select className="campus-filter" value={previous?.id??""} disabled={!previous} onChange={event=>setChoice({...choice,previous:event.target.value})}>
          {earlier.map(row=><option key={row.id} value={row.id}>{snapshotDate(row.asOf,lang)}</option>)}
        </select>
      </label>
    </div>
    {result ? <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
      <div>
        <table className="w-full text-sm">
          <thead><tr><th scope="col" className="p-2 text-left">{labels.date}</th><th scope="col" className="p-2 text-right">{t.summary}</th></tr></thead>
          <tbody>
            <tr><th scope="row" className="border-t p-2 text-left">{snapshotDate(result.previousDate,lang)}</th><td className="border-t p-2 text-right">{number.format(result.previousTotal)}</td></tr>
            <tr><th scope="row" className="border-t p-2 text-left">{snapshotDate(result.currentDate,lang)}</th><td className="border-t p-2 text-right">{number.format(result.currentTotal)}</td></tr>
            <tr><th scope="row" className="border-t p-2 text-left">{t.change}</th><td className="border-t p-2 text-right font-bold">{difference.format(result.change)} ({rate.format(result.change/result.previousTotal)})</td></tr>
          </tbody>
        </table>
        <button type="button" className="campus-filter mt-3 inline-flex items-center gap-2 font-bold" onClick={download}><Download size={16} aria-hidden />{t.export}</button>
      </div>
      <AreaTrend key={`${choice.kind}-${result.previousDate}-${result.currentDate}`} label={t.title} locale={numericLocale}
        points={[{label:snapshotDate(result.previousDate,lang),value:result.previousTotal},{label:snapshotDate(result.currentDate,lang),value:result.currentTotal}]} />
    </div> : <p className="mt-3 text-sm text-[var(--editorial-muted)]">{t.missing}</p>}
  </section>;
}
