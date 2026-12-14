import type { ReactNode } from "react";
import { ChevronDown, GraduationCap, Presentation, Table2 } from "lucide-react";
import { SnapshotComparison } from "./SnapshotComparison";
import { ageBands,modes,type Staff,type Students } from "@/lib/institute/types";
import { analyticsCopy,departments,instituteNumberLocale,snapshotDate,type Language } from "@/lib/institute/copy";
import { DonutChart, ProgrammeChart, StackChart } from "./InteractiveCharts";
import titles from "@/lib/institute/programmeNames.json";

const names:Record<string,string>=titles;
const chartBlue = "var(--analytics-blue)";
const chartTeal = "var(--analytics-teal)";
const chartViolet = "var(--analytics-violet)";
const chartAmber = "var(--analytics-amber)";
const chartNeutral = "var(--analytics-neutral)";
const modeColors = { full: chartBlue, part: chartTeal, remote: chartViolet, other: chartAmber };
const genderColors = { male: chartBlue, female: "var(--analytics-coral)", unknown: chartNeutral };
const ages={"under20":"< 20","20to24":"20–24","25to29":"25–29","30to39":"30–39","40to49":"40–49","50to59":"50–59","60plus":"60+"};
const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);

function Metrics({ items }: { items: [string, ReactNode][] }) {
  return <dl className="analytics-metrics">{items.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function SectionHeading({ type, title, children }: {
  type: "students" | "staff"; title: string; children: ReactNode;
}) {
  const Icon = type === "students" ? GraduationCap : Presentation;
  return <header className="analytics-section-heading">
    <span className="analytics-section-icon"><Icon size={21} aria-hidden /></span>
    <div><h2 id={type + "-heading"}>{title}</h2><p className="analytics-section-meta">{children}</p></div>
  </header>;
}

export function StudentCharts({ data, previous, lang }: { data: Students; previous: Students | null; lang: Language }) {
  const t=analyticsCopy[lang], f=new Intl.NumberFormat(instituteNumberLocale(lang)), sm=modes.filter(m=>m!=="other"||data.modes[m]>0);
  const series=sm.map(m=>({label:t[m],color:modeColors[m]}));
  const genders=Object.entries(data.gender).filter(([g,v])=>g!=="unknown"||v>0) as [keyof Students["gender"],number][];
  const levelTotal = (level: "bachelor" | "master") => f.format(sum(data.programmes
    .filter(programme => programme.level === level).flatMap(programme => Object.values(programme.counts))));
  return <section id="students" className="analytics-group" aria-labelledby="students-heading">
    <SectionHeading type="students" title={t.students}>
      {t.academicYear} {data.year.replace("-", "/")} <span aria-hidden>·</span> {t.date} <time dateTime={data.asOf}>{snapshotDate(data.asOf, lang)}</time>
    </SectionHeading>
    <Metrics items={[[t.programmes, f.format(data.programmes.length)], [t.bachelor, levelTotal("bachelor")], [t.master, levelTotal("master")]]} />
    <SnapshotComparison lang={lang} current={data} previous={previous} publicView />
    <div className="grid gap-4 lg:grid-cols-2">
      <DonutChart title={t.modes} slices={series.map((item,i)=>({...item,value:data.modes[sm[i]]}))} lang={lang}/>
      <DonutChart title={t.gender} slices={genders.map(([g,value])=>({label:t[g],value,color:genderColors[g]}))} lang={lang}/>
    </div>
    <StackChart title={t.age} rows={ageBands.filter(a=>a!=="unknown"||sum(Object.values(data.age[a]))>0).map(a=>({label:a==="unknown"?t.unknown:ages[a],values:sm.map(m=>data.age[a][m])}))} series={series} lang={lang}/>
    <ProgrammeChart rows={data.programmes.map(p=>({label:`${p.code} · ${names[p.level+":"+p.code]??t[p.level]}`,values:sm.map(m=>p.counts[m])}))} series={series} lang={lang}/>
    <details className="analytics-disclosure">
      <summary><Table2 size={19} aria-hidden />{t.programmes}<ChevronDown size={17} className="analytics-chevron" aria-hidden /></summary>
      <div>
      <p className="text-sm text-[var(--editorial-muted)]">{t.programmeNote}</p>
      <dl className="mt-3 flex flex-wrap gap-3 text-sm">{sm.map(m=><div key={m} className="rounded-lg border border-slate-200 px-3 py-2"><dt>{t[m]}</dt><dd><strong>{data.programmes.filter(p=>p.counts[m]>0).length}</strong> · {f.format(data.modes[m])} {t.total.toLowerCase()}</dd></div>)}</dl>
      <div className="analytics-table-region mt-4" tabIndex={0} role="region" aria-label={t.programmes}><table className="min-w-[34rem] w-full text-left text-sm">
        <thead className="border-b border-slate-200"><tr><th scope="col" className="p-2">{t.code}</th><th scope="col" className="p-2">{t.all}</th>{sm.map(m=><th scope="col" key={m} className="p-2">{t[m]}</th>)}</tr></thead>
        <tbody>{data.programmes.map(p=><tr key={p.level+p.code} className="border-b border-slate-200/70"><th scope="row" className="p-2 font-normal"><strong>{p.code}</strong><span className="ml-2 text-sm text-slate-600">{t[p.level]}</span>{names[p.level+":"+p.code]&&<span lang="uz" className="block">{names[p.level+":"+p.code]}</span>}</th><td className="p-2 font-bold">{f.format(sum(Object.values(p.counts)))}</td>{sm.map(m=><td key={m} className="p-2">{f.format(p.counts[m])}</td>)}</tr>)}</tbody>
      </table></div>
      </div>
    </details>
    {!!data.excluded&&<p className="text-sm text-slate-600">{t.excluded}: {data.excluded}</p>}
  </section>;
}
export function StaffCharts({ data, previous, lang }: { data: Staff; previous: Staff | null; lang: Language }) {
  const t = analyticsCopy[lang];
  const degrees = data.doctoral + data.candidates + data.otherDegree;
  const number = new Intl.NumberFormat(instituteNumberLocale(lang), { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(instituteNumberLocale(lang), { style: "percent", maximumFractionDigits: 1 });
  const qualifications = [
    { label: t.doctoral, color: chartViolet, value: data.doctoral },
    { label: t.candidate, color: chartTeal, value: data.candidates },
    { label: t.otherDegree, color: chartAmber, value: data.otherDegree },
    { label: t.noneDegree, color: chartNeutral, value: data.unknownDegree },
  ];
  return <section id="staff" className="analytics-group" aria-labelledby="staff-heading">
    <SectionHeading type="staff" title={t.staff}>
      {t.date} <time dateTime={data.asOf}>{snapshotDate(data.asOf, lang)}</time> <span aria-hidden>·</span> {t.positions} {number.format(data.positions)}
    </SectionHeading>
    <Metrics items={[
      [t.degreeCount, number.format(degrees)],
      [t.degree, percent.format(data.total ? degrees / data.total : 0)],
      [t.average, data.averageAge === null ? "—" : number.format(data.averageAge) + " " + t.asYears],
    ]} />
    <SnapshotComparison lang={lang} current={data} previous={previous} publicView />
    <div className="grid gap-4 lg:grid-cols-2">
      <DonutChart title={t.degree} slices={qualifications.filter((slice, index) => index !== 2 || slice.value > 0)} lang={lang}/>
      <StackChart title={t.staffAge} rows={ageBands.filter(a=>data.age[a]>0).map(a=>({label:a==="unknown"?t.unknown:ages[a],values:[data.age[a]]}))} series={[{label:t.staffTotal,color:"var(--analytics-coral)"}]} lang={lang}/>
    </div>
    <p className="text-sm text-slate-600">{t.ageCoverage}: {data.knownAge}/{data.total}</p>
    <StackChart title={t.departments} rows={data.departments.map(d=>({label:departments[d.key]?.[lang]??t.other,values:[d.doctoral,d.candidates,d.otherDegree,d.total-d.doctoral-d.candidates-d.otherDegree]}))} series={qualifications.map(({ label, color }) => ({ label, color }))} percentage lang={lang}/>
    <p className="text-sm leading-6 text-slate-600">{t.staffNote}</p>
  </section>;
}
