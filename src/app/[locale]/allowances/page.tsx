import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/routing";
import { allowanceContext, allowanceDb, enabled, isStaff, uuid, type Member, type Role } from "@/lib/allowance/server";
import { type Word, isWord, language, translator } from "@/lib/allowance/text";
import { allow } from "./actions";
import { SecondFactor } from "./SecondFactor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: {index:false,follow:false} };

const input = "w-full rounded-xl border border-slate-400/60 bg-transparent px-3 py-2";
const primary = "rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 focus-visible:outline-2";
const secondary = "rounded-xl border border-slate-400/60 px-4 py-2 font-semibold hover:border-blue-500 focus-visible:outline-2";
const degree = ["phd","dsc","unconfirmed"] as const;
const docNames = {degree:"degree",rank:"rank",submission:"submitDoc",evidence:"evidence"} as const;
const queueColumns = "id,name,department,state,percent,updated_at";
const fullColumns = queueColumns+",degree,rank,evidence,review_note,review_ref,decision_note,protocol,decision_date,payment_kind,period_from,period_to,payroll_ref";
const payrollColumns = queueColumns+",employee_ref,protocol,decision_date,payment_kind,period_from,period_to,payroll_ref";
const states = {
  teacher:["draft","submitted","returned","recommended","approved","declined","recorded"],
  reviewer:["submitted","recommended","approved","declined","recorded"],
  secretary:["recommended","approved","declined","recorded"],
  accountant:["approved","recorded"],
  admin:[],pending:[],disabled:[],
};
type State = "draft" | "submitted" | "returned" | "recommended" | "approved" | "declined" | "recorded";
type CaseItem = {id:string;name:string;department:string;state:State;percent:number|null;updated_at:string;
  employee_ref?:string;degree?:typeof degree[number];rank?:string;evidence?:string;review_note?:string;review_ref?:string;decision_note?:string;
  protocol?:string;decision_date?:string;payment_kind?:"monthly"|"once";period_from?:string;period_to?:string;payroll_ref?:string };
type FileItem = {id:string;kind:keyof typeof docNames};

export default async function AllowancePage({params,searchParams}:{
  params:Promise<{locale:string}>; searchParams:Promise<{notice?:string;case?:string;page?:string;status?:string}>;
}) {
  if (!enabled()) notFound();
  const locale = language((await params).locale);
  const q = await searchParams;
  const t = translator(locale);
  const action = allow.bind(null,locale);
  const flag = (label:Word) => <span className="inline-block w-fit rounded-full border border-blue-400/50 px-3 py-1 text-sm font-semibold">{t(label)}</span>;
  const button = (name:string,label:Word,main=true) => <button name="action" value={name} className={main ? primary : secondary}>{t(label)}</button>;
  const field = (name:string,label:Word,opts:{type?:string;required?:boolean;minLength?:number;maxLength?:number;defaultValue?:string;step?:string;min?:string;max?:string;placeholder?:string}={}) =>
    <label className="grid gap-1 text-sm font-medium">{t(label)}<input name={name} className={input} maxLength={140} {...opts}/></label>;
  const textarea = (name:string,label:Word,defaultValue?:string) => <label className="grid gap-1 text-sm font-medium">{t(label)}
    <textarea className={input} required minLength={5} maxLength={2500} rows={4} name={name} defaultValue={defaultValue}/></label>;
  const select = (name:string,label:Word,options:readonly Word[],defaultValue?:string) => <label className="grid gap-1 text-sm font-medium">{t(label)}
    <select className={input} name={name} defaultValue={defaultValue}>{options.map(o => <option className="text-slate-950" key={o} value={o}>{t(o)}</option>)}</select></label>;
  const itemId = (id:string) => <input type="hidden" name="id" value={id}/>;
  const format = (v:number) => new Intl.NumberFormat(locale).format(v);
  const line = (label:Word,v:string|number|undefined|null) => v == null || v === "" ? null :
    <div><dt className="text-sm opacity-75">{t(label)}</dt><dd className="whitespace-pre-wrap break-words font-medium">{v}</dd></div>;
  const caseLink = (id:string) => `/allowances?case=${id}`;
  const notices = ["saved","forbidden","invalid","incomplete","pdfError","capError","checkEmail","confirmError","credentials","authError","mfaError"];
  let content;
  let showLogout = false;
  try {
    const {user,member,mfa} = await allowanceContext();
    showLogout = !!user;
    if (!user) content = <section className="campus-card max-w-xl">
      <p>{t("signupHelp")}</p>
      <form action={action} className="mt-3 grid gap-3">
        {field("email","email",{type:"email",required:true,maxLength:254})}
        {field("password","password",{type:"password",required:true,maxLength:128})}
        <p className="text-sm">{t("passwordHelp")}</p>
        <div className="flex flex-wrap gap-2">{button("login","login")}{button("signup","signup",false)}</div>
      </form>
    </section>;
    else if (!member) content = <form action={action} className="campus-card max-w-xl gap-3">
      {field("name","name",{required:true,minLength:2})}
      {field("department","department",{required:true,minLength:2})}
      <div>{button("enroll","access")}</div>
    </form>;
    else if (member.role === "pending" || member.role === "disabled") content = <div className="campus-card">{flag(member.role)}<p className="mt-3">{t("blocked")}</p></div>;
    else if (isStaff(member.role) && !mfa) content = <SecondFactor locale={locale} action={action}/>;
    else {
      const db = allowanceDb();
      const role = member.role;
      if (role === "admin") {
        const page = typeof q.page === "string" && /^[1-9]\d{0,3}$/.test(q.page) ? Number(q.page) : 1;
        const [users,history] = await Promise.all([
          db.from("allowance_members").select("id,name,department,role,email,employee_ref")
            .neq("role","admin").order("role").order("created_at",{ascending:false}).order("id").range((page-1)*20,page*20),
          db.from("allowance_audit").select("id,case_id,member_id,action,created_at,allowance_members!allowance_audit_actor_fkey(name)").order("id",{ascending:false}).limit(20),
        ]);
        if (users.error || history.error) throw users.error ?? history.error;
        const members = users.data as (Member & {email:string;employee_ref:string|null})[];
        const log = history.data as unknown as {id:number;case_id:string|null;member_id:string|null;action:string;created_at:string;allowance_members:{name:string}}[];
        const event = (name:string) => {
          const key = name.replace("role:","");
          if (key === "enroll") return t("access");
          if (key === "file") return t("upload");
          if (key === "edit") return t("save");
          return isWord(key) ? t(key) : key;
        };
        content = <section className="space-y-3">
          <h2 className="text-2xl font-bold">{t("manage")}</h2><p>{t("accessNote")}</p>
          {!members.length && <p>{t("noMembers")}</p>}
          {members.slice(0,20).map(m => <div key={m.id} className="campus-card gap-2">
            {flag(m.role)}<p className="font-bold">{m.name}</p><p className="break-all text-sm">{m.department} · {m.email}</p>
            <form action={action} className="flex flex-wrap items-end gap-2">{itemId(m.id)}
              {select("role","manage",["teacher","reviewer","secretary","accountant","disabled"],m.role === "pending" ? "teacher" : m.role)}
              {field("employeeRef","employeeRef",{maxLength:64,defaultValue:m.employee_ref ?? undefined})}{button("role","save")}
            </form>
          </div>)}
          <div className="flex gap-3">
            {page>1 && <Link className={secondary} href={`/allowances?page=${page-1}`}>{t("previous")}</Link>}
            {members.length>20 && <Link className={secondary} href={`/allowances?page=${page+1}`}>{t("next")}</Link>}
          </div>
          <details className="campus-card">
            <summary className="cursor-pointer font-bold">{t("audit")}</summary>
            <ul className="mt-3 space-y-2">{log.map(v => <li key={v.id} className="border-b pb-2 text-sm">
              {new Intl.DateTimeFormat(locale,{dateStyle:"short",timeStyle:"short",timeZone:"Asia/Tashkent"}).format(new Date(v.created_at))}
              {" · "}{v.allowance_members?.name}{" · "}{event(v.action)}{" · "}{(v.case_id ?? v.member_id)?.slice(0,8)}
            </li>)}</ul>
          </details>
        </section>;
      } else {
        const staff = isStaff(role);
        const page = typeof q.page === "string" && /^[1-9]\d{0,3}$/.test(q.page) ? Number(q.page) : 1;
        const filter = typeof q.status === "string" && states[role].includes(q.status) ? q.status : undefined;
        const rawId = typeof q.case === "string" && uuid.test(q.case) ? q.case : undefined;
        const queue = db.from("allowance_cases").select(queueColumns);
        const list = staff ? queue.in("state",states[role]).neq("owner_id",member.id) : queue.eq("owner_id",member.id);
        const detail = rawId ? db.from("allowance_cases").select(role === "accountant" ? payrollColumns : fullColumns).eq("id",rawId) : null;
        const selected = detail ? (staff ? detail.in("state",states[role]).neq("owner_id",member.id) : detail.eq("owner_id",member.id)).maybeSingle() : null;
        const [rows,item] = await Promise.all([
          (filter ? list.eq("state",filter) : list).order("updated_at",{ascending:false}).order("id").range((page-1)*15,page*15),
          selected,
        ]);
        if (rows.error || item?.error) throw rows.error ?? item?.error;
        const cases = rows.data as unknown as CaseItem[];
        const current = item?.data as unknown as CaseItem | null;
        const canEdit = current && role === "teacher" && ["draft","returned"].includes(current.state);
        const files = current && role !== "accountant" ? await db.from("allowance_files").select("id,kind").eq("case_id",current.id).order("created_at") : null;
        if (files?.error) throw files.error;
        const paid = current && ["approved","recorded"].includes(current.state);
        const degreeForm = (initial?:CaseItem) => <>
          {select("degree","degree",degree,initial?.degree ?? "unconfirmed")}
          {field("rank","rank",{defaultValue:initial?.rank})}
          {textarea("evidence","evidenceText",initial?.evidence)}
        </>;
        const pageLink = (num:number) => `/allowances?page=${num}${filter ? `&status=${filter}` : ""}`;
        const label = (str:string) => isWord(str) ? t(str) : str;
        content = <section className="space-y-5">
          {flag(role as Role)}
          {current ? <>
            <Link href={pageLink(page)} className="underline">{t("back")}</Link>
            <article className="campus-card gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><h2 className="text-2xl font-bold">{current.name}</h2><p>{current.department}</p></div>
                {flag(current.state)}
              </div>
              {paid && <p className="rounded-2xl border border-emerald-500/60 p-4 font-semibold">{t("percent")} <strong className="ml-2 text-3xl tabular-nums">{current.percent == null ? "" : format(current.percent)}%</strong></p>}
              <dl className="grid gap-3 sm:grid-cols-2">
                {line("degree",current.degree ? t(current.degree):null)}{line("rank",current.rank)}
                {line("evidenceText",current.evidence)}{line("review",current.review_note)}{line("reference",current.review_ref)}
                {line("protocol",current.protocol)}{line("date",current.decision_date)}{line("note",current.decision_note)}
                {line("kind", current.payment_kind ? t(current.payment_kind):null)}
                {line("first",current.period_from?.slice(0,7))}{line("last",current.period_to?.slice(0,7))}
                {role === "accountant" && line("employeeRef",current.employee_ref)}{role === "accountant" && line("payroll",current.payroll_ref)}
              </dl>
            </article>
            {canEdit && <form action={action} className="campus-card gap-3">
              {itemId(current.id)}{degreeForm(current)}<div>{button("edit","save")}</div>
            </form>}
            {files && <article className="campus-card gap-3">
              <h3 className="text-lg font-bold">{t("docs")}</h3>
              <ul className="grid gap-2">
                {(files.data as FileItem[]).map((file,index) => <li key={file.id}>
                  <span className="flex flex-wrap items-center gap-2">
                    <a href={`/api/allowances/file/${file.id}`} className="underline">{index+1}. {t(docNames[file.kind])} · {t("download")}</a>
                    {canEdit && <form action={action}>{itemId(current.id)}<input type="hidden" name="fileId" value={file.id}/>{button("remove","remove",false)}</form>}
                  </span>
                </li>)}
              </ul>
              {canEdit && <>
                <p className="text-sm">{t("docsHelp")}</p>
                <form action={action} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                  {itemId(current.id)}
                  <label className="grid gap-1 text-sm">{t("fileType")}<select className={input} name="kind">
                    {Object.entries(docNames).map(([v,k]) => <option key={v} value={v} className="text-slate-950">{t(k)}</option>)}</select></label>
                  <label className="grid gap-1 text-sm">{t("file")}<input className={input} name="pdf" type="file" accept="application/pdf" required /></label>
                  {button("file","upload",false)}
                </form>
                <form action={action}>{itemId(current.id)}{button("submit","submit")}</form>
              </>}
            </article>}
            {role === "reviewer" && current.state === "submitted" && <form className="campus-card gap-3" action={action}>
              <h3 className="text-lg font-bold">{t("review")}</h3>
              {itemId(current.id)}{textarea("note","review")}{field("ref","reference")}
              <label className="flex items-start gap-3"><input type="checkbox" className="mt-1" name="verified" value="yes"/>{t("signed")}</label>
              <div className="flex flex-wrap gap-2">{button("recommend","recommend")}{button("return","return",false)}</div>
            </form>}
            {role === "secretary" && current.state === "recommended" && <section className="campus-card gap-3">
              <h3 className="text-lg font-bold">{t("decision")}</h3><p>{t("decisionHelp")}</p>
              <form action={action} className="grid gap-3">
                {itemId(current.id)}{field("ref","protocol",{required:true})}{field("date","date",{type:"date",required:true})}{textarea("note","note")}
                <div className="grid gap-3 sm:grid-cols-2">
                  {select("degree","degree",degree,current.degree)}
                  {field("percent","percent",{type:"number",min:"0.01",max:"60",step:"0.01"})}
                  {select("kind","kind",["monthly","once"])}
                  {field("from","first",{type:"month",placeholder:"YYYY-MM"})}
                  {field("to","last",{type:"month",placeholder:"YYYY-MM"})}
                </div>
                <div className="flex flex-wrap gap-2">{button("approve","approve")}{button("decline","decline",false)}</div>
              </form>
              <details className="mt-3">
                <summary className="cursor-pointer font-bold">{t("return")}</summary>
                <form action={action} className="mt-3 grid gap-3">
                  {itemId(current.id)}{textarea("note","note")}<div>{button("return","return",false)}</div>
                </form>
              </details>
            </section>}
            {role === "accountant" && current.state === "approved" && <form className="campus-card gap-3" action={action}>
              {itemId(current.id)}<p>{t("payrollHelp")}</p>{field("ref","payroll",{required:true})}
              <div>{button("record","record")}</div>
            </form>}
          </> : <>
            <h2 className="text-2xl font-bold">{t("queue")}</h2>
            {role === "teacher" && <details className="campus-card">
              <summary className="cursor-pointer font-bold">{t("create")}</summary>
              <form action={action} className="mt-3 grid gap-3">{degreeForm()}<div>{button("create","create")}</div></form>
            </details>}
            <nav className="flex flex-wrap gap-2" aria-label={t("queue")}>
              <Link className={filter ? secondary : primary} href="/allowances">{t("queue")}</Link>
              {states[role].map(s => <Link key={s} className={filter===s ? primary : secondary} href={`/allowances?status=${s}`}>{label(s)}</Link>)}
            </nav>
            {!cases.length && <p>{t("empty")}</p>}
            <ul className="grid gap-3 sm:grid-cols-2">
              {cases.slice(0,15).map(c => <li key={c.id} className="campus-card gap-2">
                {flag(c.state)}<h3 className="text-lg font-bold">{c.name}</h3><p>{c.department}</p>
                {c.percent != null && <p className="text-xl font-bold tabular-nums">{format(c.percent)}%</p>}
                <Link className="mt-2 w-fit underline" href={caseLink(c.id)}>{t("open")} · {c.id.slice(0,8)}</Link>
              </li>)}
            </ul>
            <div className="flex gap-3">
              {page>1 && <Link className={secondary} href={pageLink(page-1)}>{t("previous")}</Link>}
              {cases.length>15 && <Link className={secondary} href={pageLink(page+1)}>{t("next")}</Link>}
            </div>
          </>}
        </section>;
      }
    }
  } catch {
    content = <div className="campus-card" role="alert">{t("unavailable")}</div>;
  }
  const notice = typeof q.notice === "string" && notices.includes(q.notice) && isWord(q.notice) ? t(q.notice) : null;
  return <main className="container-main space-y-5 pb-16 pt-10 sm:pt-14">
    <header className="campus-banner">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black tracking-tight sm:text-5xl">{t("title")}</h1>
        {showLogout && <form action={action}>{button("logout","logout",false)}</form>}
      </div>
      <p className="mt-4 max-w-2xl">{t("intro")}</p>
      <a className="mt-2 inline-block underline" href="https://lex.uz/uz/docs/-4662181">{t("law")}</a>
    </header>
    <p className="rounded-2xl border border-slate-400/50 p-4">{t("rule")}</p>
    {notice && <p role="status" className="rounded-xl border border-blue-400/60 p-3">{notice}</p>}
    {content}
  </main>;
}
