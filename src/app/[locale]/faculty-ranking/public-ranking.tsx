"use client";

import { createClient } from "@supabase/supabase-js";
import { useEffect, useMemo, useState } from "react";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import type { SupplementLocale } from "@/lib/supplements/copy";
import { rankingStyles as styles } from "@/components/portals/styles";

type Period = {id:string; label:string; published_at:string; publication_ref:string|null};
type Row = {name:string; department:string; faculty:string; place:number; total:number};
type Result = {period:Period|null; periods:Pick<Period,"id"|"label">[]; rows:Row[]};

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
      if(error) setError(t.failed);
      else setResult(data as Result);
    });
    return ()=>abort.abort();
  },[api,requested,requestVersion,t.failed]);
  useEffect(()=>{
    function refresh() { setError("");setRequestVersion(n=>n+1); }
    window.addEventListener("faculty-ranking-published",refresh);
    window.addEventListener("focus",refresh);
    return ()=>{
      window.removeEventListener("faculty-ranking-published",refresh);
      window.removeEventListener("focus",refresh);
    };
  },[]);
  const rows=result?.rows??[];
  const faculties=[...new Set(rows.map(row=>row.faculty))].sort((a,b)=>a.localeCompare(b,locale));
  const departments=[...new Set(rows.map(row=>row.department))].sort((a,b)=>a.localeCompare(b,locale));
  const needle=filter.trim().toLocaleLowerCase(locale);
  const filtered=rows.filter(row=>row.name.toLocaleLowerCase(locale).includes(needle)
    &&(!faculty||faculty===row.faculty)&&(!department||department===row.department));
  return <section id="published-ranking" className={styles.panel} aria-labelledby="published-ranking-title">
    <div className={styles.tableHeader}>
      <h2 id="published-ranking-title">{t.final}</h2>
      {!!result?.periods.length&&<label className={styles.field}><span>{t.period}</span>
        <select value={requested||result.period?.id||""} onChange={event=>{
          setRequested(event.target.value);setResult(null);setError("");setFilter("");setDepartment("");setFaculty("");
        }}>
          {result.periods.map(period=><option key={period.id} value={period.id}>{period.label}</option>)}
        </select>
      </label>}
    </div>
    {error?<div className={styles.stack}><p className={styles.error} role="alert">{error}</p><button type="button" className={styles.button} onClick={()=>{
      setError("");setRequestVersion(n=>n+1);
    }}>{t.refresh}</button></div> : !result ? <p role="status">{t.loading}</p> : !result.period ? <p className={styles.notice}>{t.unpublishedHelp}</p> : <>
      <div className={styles.publicationBanner}>
        <span className={styles.tag}>{t.published}</span><strong>{result.period.label}</strong>
        <time dateTime={result.period.published_at}>{new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"Asia/Tashkent"}).format(new Date(result.period.published_at))}</time>
        {result.period.publication_ref&&<span>{t.publicationDecision} {result.period.publication_ref}</span>}
      </div>
      <div className={styles.filters}>
        <label className={styles.field}><span>{t.search}</span><input type="search" value={filter} onChange={event=>setFilter(event.target.value)} /></label>
        <label className={styles.field}><span>{t.department}</span><select value={department} onChange={event=>setDepartment(event.target.value)}><option value="">{t.allDepartments}</option>{departments.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className={styles.field}><span>{t.faculty}</span><select value={faculty} onChange={event=>setFaculty(event.target.value)}><option value="">{t.allFaculties}</option>{faculties.map(value=><option key={value}>{value}</option>)}</select></label>
      </div>
      <p className={styles.muted}>{t.filtered} {filtered.length} / {rows.length}</p>
      <div className={styles.tableScroll}><table>
        <thead><tr><th scope="col">{t.rank}</th><th scope="col">{t.name}</th><th scope="col">{t.department}</th><th scope="col">{t.score}</th></tr></thead>
        <tbody>{filtered.map((row,index)=><tr key={index}>
          <td>{row.place}</td><th scope="row">{row.name}<small>{row.faculty}</small></th><td>{row.department}</td>
          <td><span className={styles.score}>{new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(row.total)}</span></td>
        </tr>)}</tbody>
      </table></div>
      {!filtered.length&&<p className={styles.muted}>{t.empty}</p>}
    </>}
  </section>;
}
