"use client";

import { createClient } from "@/lib/supabase/client";
import { useRouter } from "@/i18n/routing";
import { Download, RefreshCw, Search, LayoutDashboard, Users, ClipboardCheck, CalendarDays, BarChart3, ListChecks, BookOpen, ShieldCheck, Contact, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import { parseRankingCsvRecords, rankingCsv } from "@/lib/faculty-ranking/csv";
import type { SupplementLocale } from "@/lib/supplements/copy";
import { AdminEvidenceWorkspace } from "./evidence-workspace";
import { workspaceCopy } from "@/lib/faculty-ranking/workspace-copy";
import styles from "./workspace.module.css";
import { PublicationControls } from "./publication-controls";

type Copy = typeof rankingCopy[SupplementLocale];
type Tab = "home" | "registration" | "dossiers" | "intake" | "final" | "overview" | "method" | "roster" | "access";
type Role = "admin" | "editor" | "viewer";
type Period = {id:string; label:string; published_at:string|null; hidden_at?:string|null; methodology_ref:string|null; publication_ref:string|null};
type Criterion = {id:string; label:string; max_value:number; weight:number};
type Person = {id:string; name:string; department:string; faculty:string; active:boolean};
type Row = Person & {total:number|null; place:number|null; scores:Record<string,number>|null; ref:string|null; updated_at:string|null};
type State = {role:Role; period:Period|null; periods:Period[]; criteria:Criterion[]; rows:Row[]; roster:Person[];
  access:{email:string;role:Role}[]; audit:{id:number;action:string;created_at:string;teacher:string|null;actor:string}[]};
type Entry = {teacher:string; scores:Record<string,number>; ref:string; updated_at:string|null};
type Run = (op:string, payload?:Record<string,unknown>)=>Promise<boolean>;
const errorKeys = { access_denied:"noAccess", invalid_input:"invalid", invalid_score:"invalid", stale_score:"stale", criteria_locked:"locked", period_published:"lockedPeriod", weights_required:"notReady", reference_required:"missingRef", scores_required:"noScores", csv_invalid:"csvInvalid" } as const;
const areas = [["teaching","teachingEvidence",35],["research","researchEvidence",30],["feedback","feedbackEvidence",15],["service","serviceEvidence",10],["development","developmentEvidence",10]] as const;
const references = [["Андижанский государственный университет / Andijon davlat universiteti","https://vakant.adu.uz/costumer/main"],["Каршинский государственный университет / Qarshi davlat universiteti","https://www.sdg.qarshidu.uz/about/jamoatchilik/"],["Национальное агентство / Milliy agentlik · LexUZ № 3732","https://lex.uz/en/docs/-7937311"]] as const;

function field(data:FormData,key:string) { return String(data.get(key) ?? "").trim(); }
function handle(fn:(data:FormData)=>void) {
  return (event:FormEvent<HTMLFormElement>)=>{event.preventDefault(); fn(new FormData(event.currentTarget));};
}
function Input({label,children}:{label:string;children:ReactNode}) { return <label className="portal-field"><span>{label}</span>{children}</label>; }
function Button({children,onClick,primary=false,disabled=false}:{children:ReactNode;onClick?:()=>void;primary?:boolean;disabled?:boolean}) {
  return <button type={onClick?"button":"submit"} disabled={disabled} onClick={onClick} className={primary?"portal-primary":"ranking-button"}>{children}</button>;
}

export function RankingWorkspace({locale}:{locale:SupplementLocale}) {
  const t=rankingCopy[locale];
  const client=useMemo(() => createClient(),[]);
  const router=useRouter();
  const [identity,setIdentity]=useState<string|null|undefined>();
  const currentIdentity=useRef<string|null|undefined>(undefined);
  const [state,setState]=useState<State|null>(null);
  const [tab,setTab]=useState<Tab>("home");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState(false);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const rpc=useCallback(async (op:string,p:Record<string,unknown>)=>{
    const {data,error}=await client.rpc("faculty_ranking",{op,p});
    if(error) throw new Error(error.message);
    return data;
  },[client]);
  const refresh=useCallback(async (user:string,period?:string)=>{
    let data=await rpc("state",period?{period}:{}) as State;
    if(!period&&data.role==="admin"){
      try{
        const {data:intakeState,error}=await client.rpc("faculty_ranking_evidence",{op:"admin_state",p:{}});
        const current=(intakeState as {periods?:{id:string;open:boolean;published?:boolean;ready?:boolean}[]}|null)?.periods?.find(p=>p.open&&!p.published&&p.ready);
        if(!error&&current&&current.id!==data.period?.id)data=await rpc("state",{period:current.id}) as State;
      }catch{/* Keep the available ranking state if intake information cannot be loaded. */}
    }
    if(!period && data.role==="viewer" && !data.period?.published_at) {
      const latest=data.periods.find(item=>item.published_at);
      if(latest) data=await rpc("state",{period:latest.id}) as State;
    }
    if(currentIdentity.current===user){setState(data);if(data.role!=="admin")setTab(prev=>prev==="home"?"final":prev);}
  },[rpc,client]);
  useEffect(()=>{
    const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{
      const user=session?.user.id??null;
      if(currentIdentity.current!==user){setState(null);setError("");setNotice(false);setTab("home");}
      currentIdentity.current=user;
      setIdentity(user);
    });
    return ()=>subscription.unsubscribe();
  },[client]);
  useEffect(()=>{
    if(identity) void refresh(identity).catch(error=>{if(currentIdentity.current===identity) setError(error.message);});
  },[identity,refresh]);
  async function work(fn:()=>Promise<void>,success=false) {
    if(lock.current) return false;
    lock.current=true; setBusy(true);setError("");setNotice(false);
    try{await fn();setNotice(success);return true;}
    catch(error){setError(error instanceof Error?error.message:"failed");return false;}
    finally{lock.current=false;setBusy(false);}
  }
  const run:Run=(op,payload={})=>work(async()=>{
    if(!identity) return;
    const result=await rpc(op,{period:state?.period?.id,...payload});
    await refresh(identity,op==="delete_period"?undefined:result?.period ?? state?.period?.id);
    if(op==="publish"||op==="delete_period") setTab("final");
    if(op==="hide") setTab("final");
  },true);
  const message=error.includes("dossiers_pending")?({ru:"Завершите проверку отправленных и возвращённых досье перед публикацией.",uz:"E’lon qilişdan oldin dosyelarni tekşirişni yakunlang.",en:"Complete submitted and returned dossiers before publishing."}[locale]):error.includes("criteria_have_dossiers")?({ru:"Нельзя менять критерии или удалять период с досье преподавателей.",uz:"Dosyeli davrni öçirib yoki mezonlarni özgartirib bölmaydi.",en:"Criteria and periods with dossiers cannot be removed."}[locale]):t[errorKeys[error as keyof typeof errorKeys]??"failed"];
  const live=identity && state;
  return <div id="ranking-workspace" aria-busy={busy}>
    {error&&<p className="ranking-error" role="alert">{message}</p>}
    {notice&&<p className="ranking-notice" role="status">{t.saved}</p>}
    {identity===undefined ? <p>{t.loading}</p> : !identity ?
      <a href={`/${locale}/faculty-ranking/manage/login`} className="portal-primary">{t.enter}</a> : <>
        <div className="ranking-session">
          <div className="ranking-row">
            {live&&<><strong>{t[state.role]}</strong>
              <Input label={t.period}><select value={state.period?.id??""} disabled={busy||!state.periods.length}
                onChange={e=>void work(()=>refresh(identity,e.target.value))}>
                {!state.periods.length&&<option value="">—</option>}
                {state.periods.map(p=><option key={p.id} value={p.id}>{p.label} · {p.published_at?t.published:p.hidden_at?t.hidden:t.draft}</option>)}
              </select></Input>
            </>}
          </div>
          <div className="ranking-row">
            <Button disabled={busy} onClick={()=>void work(()=>refresh(identity,state?.period?.id))}><RefreshCw size={16}/>{t.refresh}</Button>
            <Button disabled={busy} onClick={()=>void work(async()=>{const {error}=await client.auth.signOut({scope:"local"});if(error) throw error;router.replace("/faculty-ranking/manage/login");router.refresh();})}>{t.exit}</Button>
          </div>
        </div>
        {live ? <Dashboard key={state.period?.id??"none"} state={state} locale={locale} busy={busy} run={run} reportError={setError} tab={tab} setTab={setTab} />
          : !error && <p>{t.loading}</p>}
      </>}
  </div>;
}

function Dashboard({state,locale,busy,run,reportError,tab,setTab}:{
  state:State;locale:SupplementLocale;busy:boolean;run:Run;reportError:(key:string)=>void;tab:Tab;setTab:(tab:Tab)=>void;
}) {
  const t=rankingCopy[locale];
  const [query,setQuery]=useState("");
  const [dept,setDept]=useState("");
  const [faculty,setFaculty]=useState("");
  const [selected,setSelected]=useState("");
  const [editRoster,setEditRoster]=useState("");
  const [rosterQuery,setRosterQuery]=useState("");
  const [batch,setBatch]=useState<Entry[]>([]);
  const canManage=state.role==="admin";
  const period=state.period;
  const published=!!period?.published_at;
  const totalWeight=state.criteria.reduce((sum,c)=>sum+Math.round(c.weight*100),0)/100;
  const canScore=tab==="overview"&&state.role!=="viewer"&&!published&&totalWeight===100&&!!period;
  const rated=state.rows.filter(row=>row.total!==null);
  const mean=rated.length ? rated.reduce((acc,row)=>acc+Number(row.total),0)/rated.length : null;
  const number=(n:number)=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(n);
  const record=state.rows.find(row=>row.id===selected);
  const options=(column:"department"|"faculty")=>[...new Set(state.rows.map(row=>row[column]))].sort((a,b)=>a.localeCompare(b,locale));
  const [rowOrder,setRowOrder] = useState("place");
  const filtered=state.rows.filter(row=>(tab!=="final"||row.total!==null)&&(!dept||row.department===dept)&&(!faculty||row.faculty===faculty)
    &&[row.name,row.department,row.faculty].join(" ").toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)));
  filtered.sort((a,b)=>{
    if(rowOrder==="name")return a.name.localeCompare(b.name,locale);
    if(rowOrder==="department")return a.department.localeCompare(b.department,locale)||a.name.localeCompare(b.name,locale);
    return (a.place??Infinity)-(b.place??Infinity)||a.name.localeCompare(b.name,locale);
  });
  const sortLabel={ru:"Сортировка",uz:"Saralash",en:"Sort by"}[locale];
  const w=workspaceCopy[locale];
  const groups:{label:string;items:{key:Tab;label:string;icon:LucideIcon}[]}[]=[
    {label:w.workflow,items:[{key:"home",label:w.home,icon:LayoutDashboard},{key:"registration",label:w.registration,icon:Users},{key:"dossiers",label:w.dossiers,icon:ClipboardCheck},{key:"intake",label:w.intake,icon:CalendarDays}]},
    {label:w.ranking,items:[{key:"final",label:w.results,icon:BarChart3},{key:"overview",label:w.manual,icon:ListChecks}]},
    {label:w.settings,items:[{key:"method",label:t.method,icon:BookOpen},{key:"roster",label:w.roster,icon:Contact},{key:"access",label:t.access,icon:ShieldCheck}]}
  ];
  const allowed=(key:Tab)=>canManage||key==="final"||key==="method"||(key==="overview"&&state.role==="editor");
  const flowTab=tab==="home"||tab==="registration"||tab==="dossiers"||tab==="intake";
  const title=groups.flatMap(g=>[...g.items]).find(i=>i.key===tab)?.label??t.title;
  const [importLine, setImportLine] = useState<number | null>(null);
  const lineLabel = {ru:"Строка CSV",uz:"CSV satri",en:"CSV line"}[locale];
  function download(filename:string,rows:(string|number|null|undefined)[][]) {
    const url=URL.createObjectURL(new Blob([rankingCsv(rows)],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a"); link.href=url;link.download=filename;link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const csvHeader=["id","updated_at",t.name,"reference",...state.criteria.map(c=>`${c.label} [${c.id}]`)];
  async function preview(file:File|null) {
    setBatch([]);reportError("");setImportLine(null);
    if(!file||file.size>1_000_000) {reportError("csv_invalid");return;}
    try {
      const [header,...rows]=parseRankingCsvRecords(await file.text());
      if(!header||header.values.length!==csvHeader.length||csvHeader.some((key,i)=>i!==2&&key!==header.values[i])) throw new Error(String(header?.line ?? 1));
      const entries:Entry[]=[];
      const ids=new Set<string>();
      for(const { values: row, line } of rows) {
        if(row.slice(3).every(value=>value.trim()==="")) continue;
        const [id,stamp,,ref,...values]=row;
        const rosterRow=state.rows.find(item=>item.id===id&&item.active);
        if(!rosterRow||ids.has(id)||stamp!==(rosterRow.updated_at??"")||!ref||ref.trim().length<2||ref.length>250||values.length!==state.criteria.length) throw new Error(String(line));
        const scores=Object.fromEntries(state.criteria.map((criterion,i)=>{
          const input=values[i].trim().replace(",",".");
          const number=Number(input);
          if(!/^\d+(?:\.\d{1,2})?$/.test(input)||number>criterion.max_value) throw new Error(String(line));
          return [criterion.id,number];
        }));
        ids.add(id);entries.push({teacher:id,updated_at:stamp||null,ref,scores});
      }
      if(!entries.length||entries.length>500) throw new Error();
      setBatch(entries);
    } catch (error) {
      const line = error instanceof Error ? Number(error.message) : 0;
      if (Number.isInteger(line) && line > 0) setImportLine(line);
      reportError("csv_invalid");
    }
  }
  return <div className={styles.shell}>
    <nav className={styles.nav} aria-label={t.title}>{groups.map(g=>{const items=g.items.filter(i=>allowed(i.key));return items.length>0&&<div className={styles.navGroup} key={g.label}><span className={styles.navLabel}>{g.label}</span>{items.map(({key,label,icon:Icon})=><button type="button" key={key} className={styles.navButton} aria-current={tab===key?"page":undefined} onClick={()=>setTab(key)}><Icon size={18} aria-hidden/> {label}</button>)}</div>})}</nav>
    <div className={styles.content}>
    {!flowTab&&<div className={styles.hero}><div><h2>{title}</h2><p>{period?.label??w.noPeriod}</p></div><a className="rounded-lg border border-white/40 px-3 py-2 text-sm font-semibold text-white" href={`/${locale}/faculty-ranking`}>{w.public}</a></div>}
    {canManage&&flowTab&&<AdminEvidenceWorkspace locale={locale} section={tab} periodId={period?.id} onNavigate={setTab}/>}
    {canManage&&period&&tab==="final"&&<PublicationControls t={t} period={period} busy={busy} scored={rated.length}
      onHide={()=>void run("hide")} onPublish={ref=>void run("publish",{ref})}
      onDelete={()=>void run("delete_period",{confirm:period.label})} />}
    {tab==="overview"&&<>
      {period ? <div className="ranking-row"><span className="ranking-tag">{published?t.published:period.hidden_at?t.hidden:t.draft}</span>{period.publication_ref&&<span>{period.publication_ref}</span>}</div>
        : <p className="ranking-notice">{t.noPeriod}</p>}
      <dl className="ranking-stats">
        {[[t.total,state.rows.length],[t.rated,rated.length],[t.pending,state.rows.length-rated.length],[t.mean,mean===null?"—":number(mean)]].map(([label,value])=>
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {period&&!published&&totalWeight!==100&&<p className="ranking-notice">{t.notReady}</p>}
      {canScore&&<details className="portal-panel">
        <summary>{t.import}</summary>
        <p>{t.importHelp}</p>
        <div className="ranking-row">
          <Button onClick={()=>download("faculty-ranking-template.csv",[csvHeader,...state.rows.filter(r=>r.active).map(r=>[r.id,r.updated_at,r.name,"",...state.criteria.map(()=>"")])])}><Download size={16}/>{t.template}</Button>
          <Input label={t.import}><input type="file" accept=".csv,text/csv" onChange={e=>{void preview(e.target.files?.[0]??null);e.currentTarget.value="";}} /></Input>
        </div>
        {importLine !== null && <p className="ranking-error" role="alert">{lineLabel} {importLine}</p>}
        {!!batch.length&&<div className="ranking-stack"><p>{t.importReady} <strong>{batch.length}</strong></p>
          <ul>{batch.slice(0,8).map(entry=><li key={entry.teacher}>{state.rows.find(r=>r.id===entry.teacher)?.name} · {entry.ref}</li>)}</ul>
          <div className="ranking-row">
            <Button primary disabled={busy} onClick={()=>void run("scores",{entries:batch}).then(ok=>{if(ok)setBatch([]);})}>{t.importConfirm}</Button>
            <Button onClick={()=>setBatch([])}>{t.cancel}</Button>
          </div>
        </div>}
      </details>}
    </>}
    {tab==="final"&&!published&&<section className="portal-panel">
      <h2>{w.draftPreview}</h2><p>{period?.hidden_at?t.hiddenHelp:t.unpublishedHelp}</p>
      {state.role!=="viewer"&&<div className="ranking-row"><Button onClick={()=>setTab("overview")}>{t.overview}</Button></div>}
    </section>}
    {(tab==="overview"||(tab==="final"&&(published||canManage)))&&<>
      <section className="portal-panel">
        <div className="ranking-table-header">
          <h2>{tab==="final"?t.final:t.overview}</h2>
          <Button disabled={!filtered.length} onClick={()=>download("faculty-ranking.csv",[[t.rank,t.name,t.department,t.faculty,t.score],...filtered.map(r=>[r.place,r.name,r.department,r.faculty,r.total])])}><Download size={16}/>{t.export}</Button>
        </div>
        {tab==="final"&&<div className="ranking-publication-banner">
          <span className="ranking-tag">{published?t.published:period?.hidden_at?t.hidden:t.draft}</span><strong>{period?.label}</strong>
          {period?.published_at&&<time dateTime={period.published_at}>{new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeZone:"Asia/Tashkent"}).format(new Date(period.published_at))}</time>}
          {period?.publication_ref&&<span>{t.publicationDecision} {period.publication_ref}</span>}
        </div>}
        <div className="ranking-filters">
          <Input label={sortLabel}><select value={rowOrder} onChange={event=>setRowOrder(event.target.value)}>
            <option value="place">{t.rank}</option><option value="name">{t.name}</option><option value="department">{t.department}</option>
          </select></Input>
          <Input label={t.search}><div className="ranking-search"><Search size={17} aria-hidden/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} /></div></Input>
          <Input label={t.department}><select value={dept} onChange={e=>setDept(e.target.value)}><option value="">{t.allDepartments}</option>{options("department").map(x=><option key={x}>{x}</option>)}</select></Input>
          <Input label={t.faculty}><select value={faculty} onChange={e=>setFaculty(e.target.value)}><option value="">{t.allFaculties}</option>{options("faculty").map(x=><option key={x}>{x}</option>)}</select></Input>
        </div>
        {record&&canScore&&<form key={record.id+String(record.updated_at)} className="ranking-editor" onSubmit={handle(data=>{
          const scores=Object.fromEntries(state.criteria.map(c=>[c.id,Number(field(data,c.id))]));
          void run("scores",{entries:[{teacher:record.id,updated_at:record.updated_at,ref:field(data,"ref"),scores}]}).then(ok=>{if(ok)setSelected("");});
        })}>
          <h3>{record.name}</h3>
          <div className="ranking-filters">{state.criteria.map(c=><Input key={c.id} label={`${c.label} · ${c.weight}%`}>
            <input name={c.id} type="number" min="0" max={c.max_value} step=".01" required defaultValue={record.scores?.[c.id]} />
          </Input>)}</div>
          <Input label={t.source}><input name="ref" minLength={2} maxLength={250} required defaultValue={record.ref??""} /></Input>
          <div className="ranking-row"><Button primary disabled={busy}>{t.save}</Button><Button onClick={()=>setSelected("")}>{t.cancel}</Button></div>
        </form>}
        <p className="portal-muted">{t.filtered} {filtered.length} / {state.rows.length}</p>
        <div className="ranking-table-scroll"><table><thead><tr><th>{t.rank}</th><th>{t.name}</th><th>{t.department}</th><th>{t.score}</th>{canScore&&<th>{t.edit}</th>}</tr></thead>
          <tbody>{filtered.map(row=><tr key={row.id}><td>{row.place??"—"}</td><th scope="row">{row.name}<small>{row.faculty}</small></th>
            <td>{row.department}</td><td>{row.total===null?<span className="portal-muted">{t.pending}</span>:<span className="ranking-tag">{number(row.total)}</span>}</td>
            {canScore&&<td>{row.active&&<Button onClick={()=>setSelected(row.id)}>{row.total===null?t.edit:t.change}</Button>}</td>}</tr>)}</tbody>
        </table></div>
        {!filtered.length&&<p className="portal-muted">{t.empty}</p>}
      </section>
    </>}
    {tab==="method"&&<>
      <section className="portal-panel">
        <h2>{t.methodologyTitle}</h2><p>{t.pilot}</p>
        <dl className="ranking-blocks">{areas.map(([title,evidence,weight])=>
          <div key={title}><dt>{t[title]} <strong>{weight}%</strong></dt><dd>{t[evidence]}</dd></div>)}</dl>
        <p>{t.formula}</p>
        {!!state.criteria.length&&<><h3>{t.criterion} · {period?.label}</h3><ul>{state.criteria.map(c=><li key={c.id}>{c.label} · {c.weight}% · {t.max} {c.max_value}</li>)}</ul></>}
        {period?.methodology_ref&&<p>{t.methodologyRef} · {period.methodology_ref}</p>}
        <h3>{t.practiceTitle}</h3><ul>{references.map(([label,url])=><li key={url}><a href={url} target="_blank" rel="noreferrer">{label}</a></li>)}</ul>
      </section>
      {canManage&&<section className="portal-panel">
        <form className="ranking-row" onSubmit={handle(data=>void run("period",{label:field(data,"label")}))}>
          <Input label={t.newPeriod}><input name="label" required minLength={3} maxLength={100} /></Input><Button disabled={busy}>{t.newPeriod}</Button>
        </form>
        {period&&<>
          <h3>{t.weights} {number(totalWeight)} / 100%</h3>
          {!published&&!rated.length ? <>
            {!state.criteria.length&&<Button onClick={()=>void run("preset",{locale})} disabled={busy}>{t.preset}</Button>}
            {state.criteria.map(criterion=><CriterionForm key={criterion.id+criterion.label+criterion.weight+criterion.max_value} criterion={criterion} t={t} run={run} busy={busy} />)}
            <CriterionForm t={t} run={run} busy={busy} />
          </> : <ul>{state.criteria.map(c=><li key={c.id}>{c.label} · {c.weight}% · {t.max} {c.max_value}</li>)}</ul>}
          {!published&&(
            <form key={period.methodology_ref??"empty"} className="ranking-row" onSubmit={handle(data=>void run("methodology",{ref:field(data,"ref")}))}>
              <Input label={t.methodologyRef}><input name="ref" required minLength={2} maxLength={250} defaultValue={period.methodology_ref??""} /></Input><Button disabled={busy}>{t.save}</Button>
            </form>
          )}
        </>}
      </section>}
    </>}
    {tab==="roster"&&canManage&&<section className="portal-panel">
      <div className="ranking-table-header"><h2>{t.roster}</h2><Button onClick={()=>setEditRoster("new")}>{t.addTeacher}</Button></div>
      <p>{t.sourceRoster}</p>
      {editRoster&&<RosterForm key={editRoster} row={state.roster.find(r=>r.id===editRoster)} t={t} busy={busy} run={run} finish={()=>setEditRoster("")} />}
      <Input label={t.search}><input type="search" value={rosterQuery} onChange={e=>setRosterQuery(e.target.value)} /></Input>
      <ul className="ranking-roster-list">{state.roster.filter(row=>[row.name,row.department,row.faculty].join(" ").toLocaleLowerCase(locale).includes(rosterQuery.trim().toLocaleLowerCase(locale))).map(row=><li key={row.id}><span><strong>{row.name}</strong><small>{row.department} · {row.faculty}</small></span><Button onClick={()=>setEditRoster(row.id)}>{t.change}</Button></li>)}</ul>
    </section>}
    {tab==="access"&&canManage&&<section className="portal-panel">
      <h2>{t.access}</h2>
      <form className="ranking-row" onSubmit={handle(data=>void run("access",{email:field(data,"email"),role:field(data,"role")}))}>
        <Input label={t.email}><input name="email" type="email" required /></Input>
        <Input label={t.role}><select name="role"><option value="editor">{t.editor}</option><option value="viewer">{t.viewer}</option></select></Input>
        <Button disabled={busy}>{t.grant}</Button>
      </form>
      <ul className="ranking-roster-list">{state.access.map(a=><li key={a.email}><span>{a.email} · {t[a.role]}</span>
        {a.role!=="admin"&&<Button onClick={()=>void run("access",{email:a.email,role:"remove"})} disabled={busy}>{t.revoke}</Button>}</li>)}</ul>
      {!!state.audit.length&&<><h3>{t.history}</h3><ul className="ranking-roster-list">{state.audit.map(a=><li key={a.id}><span>
        {new Intl.DateTimeFormat(locale,{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Tashkent"}).format(new Date(a.created_at))}
        {" · "}{a.action==="scores"?t.edit:a.action==="publish"?t.publish:a.action==="republish"?t.republish:a.action==="delete_period"?t.deletePeriod:a.action==="methodology"?t.method:t.hide}{a.teacher&&` · ${a.teacher}`}
        <small>{a.actor}</small></span></li>)}</ul></>}
    </section>}
  </div></div>;
}

function CriterionForm({criterion,t,run,busy}:{criterion?:Criterion;t:Copy;run:Run;busy:boolean}) {
  return <form className="ranking-criterion-form" onSubmit={event=>{
    event.preventDefault();
    const form=event.currentTarget, data=new FormData(form);
    void run("criterion",{id:criterion?.id,label:field(data,"label"),max_value:Number(field(data,"max")),weight:Number(field(data,"weight"))})
      .then(ok=>{if(ok&&!criterion)form.reset();});
  }}>
    <Input label={t.criterion}><input name="label" required minLength={2} maxLength={140} defaultValue={criterion?.label} /></Input>
    <Input label={t.max}><input type="number" name="max" min=".01" max="1000000" step=".01" required defaultValue={criterion?.max_value} /></Input>
    <Input label={t.weight}><input type="number" name="weight" min=".01" max="100" step=".01" required defaultValue={criterion?.weight} /></Input>
    <Button disabled={busy}>{criterion?t.save:t.addCriterion}</Button>
    {criterion&&<Button disabled={busy} onClick={()=>void run("remove_criterion",{id:criterion.id})}>{t.remove}</Button>}
  </form>;
}

function RosterForm({row,t,busy,run,finish}:{row?:Person;t:Copy;busy:boolean;run:Run;finish:()=>void}) {
  return <form className="ranking-editor" onSubmit={handle(data=>void run("roster",{id:row?.id,name:field(data,"name"),
    department:field(data,"department"),faculty:field(data,"faculty"),active:data.has("active")}).then(ok=>{if(ok)finish();}))}>
    <div className="ranking-filters">
      <Input label={t.name}><input name="name" minLength={3} maxLength={200} required defaultValue={row?.name} /></Input>
      <Input label={t.department}><input name="department" minLength={2} maxLength={200} required defaultValue={row?.department} /></Input>
      <Input label={t.faculty}><input name="faculty" minLength={2} maxLength={200} required defaultValue={row?.faculty} /></Input>
    </div>
    {row&&<label><input type="checkbox" name="active" defaultChecked={row.active} /> {t.active}</label>}
    <div className="ranking-row"><Button primary disabled={busy}>{t.save}</Button><Button onClick={finish}>{t.cancel}</Button></div>
  </form>;
}

