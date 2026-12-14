"use client";

import { Award, Crown, Medal, Search, Trophy } from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { useEffect, useMemo, useState } from "react";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import type { SupplementLocale } from "@/lib/supplements/copy";
import { rankingStyles as styles } from "@/components/portals/styles";

type Period = {id:string; label:string; published_at:string; publication_ref:string|null};
type Row = {name:string; department:string; faculty:string; place:number; total:number};
type Result = {period:Period|null; periods:Pick<Period,"id"|"label">[]; rows:Row[]};

const awards = {
  1: {icon:Crown,badge:"bg-[#f7df9f] text-[#593c0d] [.dark_&]:bg-[#67491d] [.dark_&]:text-[#fff1cc]",card:"border-[#dcb961] bg-linear-to-br from-[#fff7df] to-card [.dark_&]:border-[#88652c] [.dark_&]:from-[#3b2e1c]"},
  2: {icon:Medal,badge:"bg-[#dde7f1] text-[#264464] [.dark_&]:bg-[#344b62] [.dark_&]:text-[#e4f0ff]",card:"border-[#b7c8d9] bg-linear-to-br from-[#f0f5fa] to-card [.dark_&]:border-[#4e657a] [.dark_&]:from-[#253341]"},
  3: {icon:Award,badge:"bg-[#f3d9cc] text-[#6d3824] [.dark_&]:bg-[#623c2e] [.dark_&]:text-[#ffe6d8]",card:"border-[#debaaa] bg-linear-to-br from-[#fbefe8] to-card [.dark_&]:border-[#805749] [.dark_&]:from-[#3b2a26]"},
} as const;

export function PublicRanking({locale,url,publishableKey}:{locale:SupplementLocale;url:string;publishableKey:string}) {
  const t=rankingCopy[locale];
  const api=useMemo(()=>createClient(url,publishableKey,{auth:{
    storageKey:"okko-public-faculty-ranking",persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,
  }}),[url,publishableKey]);
  const [requested,setRequested]=useState("");
  const [result,setResult]=useState<Result|null>(null);
  const [error,setError]=useState("");
  const [filter,setFilter]=useState("");
  const [department,setDepartment]=useState("");
  const [faculty,setFaculty]=useState("");
  const [requestVersion,setRequestVersion]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    void api.rpc("faculty_ranking_published",{requested_period:requested||null}).abortSignal(abort.signal).then(({data,error})=>{
      if(abort.signal.aborted) return;
      if(error) { setResult(null); setError(t.failed); }
      else {
        const next = data as Result;
        setResult(next);
        if (requested && next.period?.id !== requested) {
          setRequested("");
          setDepartment("");
          setFaculty("");
          setFilter("");
        }
      }
    });
    return ()=>abort.abort();
  },[api,requested,requestVersion,t.failed]);
  useEffect(()=>{
    function refresh() {
      if (document.visibilityState === "visible") {
        setError("");
        setRequestVersion(n=>n+1);
      }
    }
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange",refresh);
    window.addEventListener("focus",refresh);
    return ()=>{
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",refresh);
      window.removeEventListener("focus",refresh);
    };
  },[]);
  const [sort, setSort] = useState("place");
  const rows=result?.rows??[];
  const faculties=[...new Set(rows.map(row=>row.faculty))].sort((a,b)=>a.localeCompare(b,locale));
  const departments=[...new Set(rows.map(row=>row.department))].sort((a,b)=>a.localeCompare(b,locale));
  const needle=filter.trim().toLocaleLowerCase(locale);
  const filtered=rows.filter(row=>row.name.toLocaleLowerCase(locale).includes(needle)
    &&(!faculty||faculty===row.faculty)&&(!department||department===row.department));
  const order = new Intl.Collator(locale, { numeric: true });
  filtered.sort((a,b)=>{
    if (sort === "name") return order.compare(a.name,b.name) || a.place-b.place;
    if (sort === "department") return order.compare(a.department,b.department) || a.place-b.place;
    if (sort === "scoreAsc") return a.total-b.total || order.compare(a.name,b.name);
    return a.place-b.place || order.compare(a.name,b.name);
  });
  const sorting = {
    ru:{ label:"Сортировка", score:"Баллы по возрастанию" },
    uz:{ label:"Saralash", score:"Ball o‘sish tartibida" },
    en:{ label:"Sort by", score:"Score, low to high" },
  }[locale];
  const number = new Intl.NumberFormat(locale,{maximumFractionDigits:2});
  const leaders = rows.filter(row=>row.place<=3);
  const podium = ([1,2,3] as const).flatMap(place=>{
    const members=leaders.filter(row=>row.place===place);
    return members.length ? [{place,members}] : [];
  });
  return <section id="published-ranking" className={styles.panel} aria-labelledby="published-ranking-title">
    <div className={styles.tableHeader}>
      <h2 id="published-ranking-title">{t.final}</h2>
      {!!result?.periods.length&&<label className={styles.field}><span>{t.period}</span>
        <select value={result.period?.id||""} onChange={event=>{
          setRequested(event.target.value);setResult(null);setError("");setFilter("");setDepartment("");setFaculty("");
        }}>
          {result.periods.map(period=><option key={period.id} value={period.id}>{period.label}</option>)}
        </select>
      </label>}
    </div>
    {error?<div className={styles.stack}><p className={styles.error} role="alert">{error}</p><button type="button" className={styles.button} onClick={()=>{
      setError("");setRequestVersion(n=>n+1);
    }}>{t.refresh}</button></div> : !result ? <p role="status">{t.loading}</p> : !result.period ? <div className="grid justify-items-center gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-5 py-10 text-center">
      <Trophy aria-hidden className="size-9 text-muted-foreground" />
      <p className="max-w-md text-muted-foreground">{t.unpublishedHelp}</p>
    </div> : <>
      <div className={styles.publicationBanner}>
        <span className={styles.tag}>{t.published}</span><strong>{result.period.label}</strong>
        <time dateTime={result.period.published_at}>{new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"Asia/Tashkent"}).format(new Date(result.period.published_at))}</time>
        {result.period.publication_ref&&<span>{t.publicationDecision} {result.period.publication_ref}</span>}
      </div>
      {podium.length>0 && <section aria-labelledby="ranking-leaders" className="mt-3 grid gap-4">
        <div className="flex items-center gap-2.5">
          <Trophy aria-hidden size={21} className="text-primary" />
          <h3 id="ranking-leaders" className="text-xl font-bold">{t.leaders}</h3>
        </div>
        <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
          {podium.map(({place,members})=>{
            const { icon: Icon, badge, card } = awards[place];
            return <li key={place} className={`relative rounded-xl border p-4 sm:p-5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 [.accessibility-mode_&]:animate-none ${card}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${badge}`}>
                  <Icon size={18} aria-hidden />{t.rank} {place}
                </span>
                <span className="text-xl font-extrabold tabular-nums">{number.format(members[0].total)} <small className="text-xs font-medium text-muted-foreground">/ 100</small></span>
              </div>
              <ul className="m-0 mt-3 grid list-none gap-2 p-0">
                {members.slice(0,2).map((row,index)=><li key={index} className="min-w-0 break-words">
                  <strong className="block text-base leading-snug">{row.name}</strong>
                  <span className="text-sm text-muted-foreground">{row.department}</span>
                </li>)}
              </ul>
              {members.length>2 && <a href="#rankings-table" className="mt-2 inline-block text-sm font-medium text-primary underline [.dark_&]:text-blue-200" onClick={()=>{setFilter("");setDepartment("");setFaculty("");}}>{t.moreLeaders} +{members.length-2}</a>}
            </li>;
          })}
        </ol>
      </section>}
      <div className={styles.filters}>
        <label className={styles.field}><span>{sorting.label}</span><select value={sort} onChange={event=>setSort(event.target.value)}>
          <option value="place">{t.rank}</option><option value="name">{t.name}</option>
          <option value="department">{t.department}</option><option value="scoreAsc">{sorting.score}</option>
        </select></label>
        <label className={styles.field}><span>{t.search}</span><div className={styles.search}><Search size={17} aria-hidden /><input type="search" value={filter} onChange={event=>setFilter(event.target.value)} /></div></label>
        <label className={styles.field}><span>{t.department}</span><select value={department} onChange={event=>setDepartment(event.target.value)}><option value="">{t.allDepartments}</option>{departments.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className={styles.field}><span>{t.faculty}</span><select value={faculty} onChange={event=>setFaculty(event.target.value)}><option value="">{t.allFaculties}</option>{faculties.map(value=><option key={value}>{value}</option>)}</select></label>
      </div>
      <p className={styles.muted}>{t.filtered} {filtered.length} / {rows.length}</p>
      <div id="rankings-table" className={`${styles.tableScroll} scroll-mt-24`}><table>
        <thead><tr><th scope="col">{t.rank}</th><th scope="col">{t.name}</th><th scope="col" className="hidden sm:table-cell">{t.department}</th><th scope="col">{t.score}</th></tr></thead>
        <tbody>{filtered.map((row,index)=>{
          const award = awards[row.place as keyof typeof awards];
          const Icon = award?.icon;
          return <tr key={index}>
          <td>{Icon ? <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold tabular-nums ${award.badge}`}><Icon size={16} aria-hidden />{row.place}</span> : row.place}</td><th scope="row" className="[overflow-wrap:anywhere]">{row.name}<small>{row.faculty}</small><small className="sm:!hidden">{row.department}</small></th><td className="hidden sm:table-cell">{row.department}</td>
          <td><span className={styles.score}>{number.format(row.total)}</span></td>
          </tr>;
        })}</tbody>
      </table></div>
      {!filtered.length&&<p className={styles.muted}>{t.empty}</p>}
    </>}
  </section>;
}
