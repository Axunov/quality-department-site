"use client";

import { useTranslations } from "next-intl";
import type { Locale } from "@/lib/accreditation/specialData";
import { projectLabel } from "@/lib/accreditation/localization";
import { registryHref } from "@/lib/accreditation/workspace";
import { Link } from "@/i18n/routing";

type Row = { code:string; project_code:string; completion_percent:number; overdue:boolean; status:string };
type Unit = { key:string; unit:string; items:Row[] };

export function ReadinessHeatmap({ units, locale }: { units: Unit[]; locale:Locale }) {
  const t = useTranslations("AccreditationUpgrade");
  const columns = Array.from(new Set(units.flatMap(unit=>unit.items.map(row=>`${row.project_code}:${row.code.split(".")[0]}`))));
  columns.sort((a,b)=>a.localeCompare(b,locale,{numeric:true}));
  if (!columns.length) return null;
  const cellColor = (progress:number) => progress >= 80 ? "bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-200" :
    progress >= 50 ? "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-200" :
      "bg-rose-100 text-rose-950 dark:bg-rose-950 dark:text-rose-200";
  return <div className="mt-5 overflow-x-auto rounded-xl border border-border">
    <table className="w-full border-collapse text-sm tabular-nums">
      <caption className="bg-secondary p-3 text-start font-bold">{t("heatmap")}</caption>
      <thead><tr>
        <th scope="col" className="min-w-40 p-2 text-start">{t("unit")}</th>
        {columns.map(key => {
          const [project,section] = key.split(":");
          const label = projectLabel(project,locale);
          return <th key={key} scope="col" className="min-w-24 border-s border-border p-2 text-center" title={label}>{t("chapter",{section})}
            <span className="mt-1 block text-xs font-normal">{label}</span></th>;
        })}
      </tr></thead>
      <tbody>{units.map(({key,unit,items}) => {
        const sums = new Map<string,{n:number; points:number}>();
        for (const row of items) {
          const id=`${row.project_code}:${row.code.split(".")[0]}`, value=sums.get(id) ?? {n:0,points:0};
          value.n++; value.points+=Number(row.completion_percent || 0);
          sums.set(id,value);
        }
        return <tr key={key} className="border-t border-border">
          <th scope="row" className="p-2 text-start font-semibold">{unit}</th>
          {columns.map(column=>{
            const value=sums.get(column);
            if (!value) return <td className="border-s border-border text-center text-muted-foreground" key={column}>—</td>;
            const progress=Math.round(value.points/value.n);
            return <td key={column} className={`border-s border-border p-2 text-center font-bold ${cellColor(progress)}`}>
              {progress}% <small className="block font-normal">n = {value.n}</small>
            </td>;
          })}
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

export function CriticalRisks({ rows }: { rows: (Row & { due_date: string | null; days_left:number|null })[] }) {
  const t = useTranslations("AccreditationUpgrade");
  const active = rows.filter(row=>row.status!=="approved" && (row.overdue || row.status==="revision" || (row.days_left!==null&&row.days_left<=7)))
    .sort((a,b)=> Number(b.overdue)-Number(a.overdue) || (a.days_left??999)-(b.days_left??999)).slice(0,8);
  return <section className="mt-5 rounded-xl border border-border p-3">
    <h3 className="font-bold">{t("risks")}</h3>
    {active.length ? <ul className="mt-2 grid gap-2 sm:grid-cols-2">{active.map(row=>{
      const href=registryHref(row.project_code,{indicator:row.code});
      const content=<><strong>{row.code}</strong><span>{row.overdue ? t("overdue") : row.status==="revision" ? t("returned") : t("soon")} {row.due_date}</span></>;
      return <li key={`${row.project_code}:${row.code}`} className="rounded-lg bg-secondary px-3 py-2 text-sm">
        {href ? <Link href={href} className="flex flex-wrap justify-between gap-2 hover:underline">{content}</Link> : content}
      </li>;
    })}</ul> : <p className="mt-2 text-sm text-muted-foreground">{t("noRisks")}</p>}
  </section>;
}
