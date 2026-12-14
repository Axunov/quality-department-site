"use client";import {surveyText} from "@/lib/surveyI18n";import {useCallback,useEffect,useMemo,useRef,useState} from "react";import {createClient} from "@/lib/supabase/client";import {appealStatusLabel} from "@/lib/studentAppealI18n";import AppealReplyDraft from "./AppealReplyDraft";type Appeal = {
  id: string; appeal_number: string; subject: string; status: string; category: string; preferred_locale: string;
  anonymous: boolean; confidential: boolean; created_at: string; updated_at: string; admin_seen_at: string | null;
  due_at: string | null; assigned_to: string | null; submitter_name: string | null; group_name: string | null;
  contact_value: string | null; contact_type: string | null; body: string;
  student: { participant_name: string | null; student_identifier: string | null } | null;
};
type Message = { id: string; body: string; internal: boolean; author_type: string };
type Attachment = { id: string; url?: string; original_name: string };
const tx={ru:{title:"Обращения студентов",lead:"Регистрация, рассмотрение и ответы с полным журналом действий",search:"Номер, тема или студент",all:"Все статусы",number:"Номер",student:"Студент",subject:"Тема",status:"Статус",date:"Дата",select:"Выберите обращение",message:"Ответ студенту",internal:"Внутренний комментарий",send:"Отправить",save:"Сохранить статус",history:"Переписка",conf:"Конфиденциально",announcement:"Новое уведомление студентам",publish:"Опубликовать всем",titles:"Заголовок",bodies:"Текст"},uz:{title:"Talabalar murojaatlari",lead:"Töliq amallar jurnali bilan röyxatga oliş, körib çiqiş va javob beriş",search:"Raqam, mavzu yoki talaba",all:"Barça holatlar",number:"Raqam",student:"Talaba",subject:"Mavzu",status:"Holat",date:"Sana",select:"Murojaatni tanlang",message:"Talabaga javob",internal:"Içki izoh",send:"Yuboriş",save:"Holatni saqlaş",history:"Yozişmalar",conf:"Maxfiy",announcement:"Talabalarga yangi bildirişnoma",publish:"Barçaga e’lon qiliş",titles:"Sarlavha",bodies:"Matn"},en:{title:"Student appeals",lead:"Register, process and reply with a complete action trail",search:"Number, subject or student",all:"All statuses",number:"Number",student:"Student",subject:"Subject",status:"Status",date:"Date",select:"Select an appeal",message:"Reply to student",internal:"Internal note",send:"Send",save:"Save status",history:"Conversation",conf:"Confidential",announcement:"New student notification",publish:"Publish to everyone",titles:"Title",bodies:"Body"}} as const;
const queueCopy={
 ru:{ assignee:"Ответственный", due:"Срок ответа", overdue:"Просрочено", unassigned:"Не назначен", all:"Вся очередь", save:"Сохранить рассмотрение", saved:"Изменения сохранены.", error:"Не удалось сохранить рассмотрение. Обновите очередь и повторите.", directory:"Не удалось загрузить список исполнителей.", tz:"Срок до конца дня по Ташкенту" },
 uz:{ assignee:"Mas’ul", due:"Javob muddati", overdue:"Muddati o‘tgan", unassigned:"Tayinlanmagan", all:"Barcha murojaatlar", save:"O‘zgarishlarni saqlash", saved:"O‘zgarishlar saqlandi.", error:"O‘zgarishlar saqlanmadi. Ro‘yxatni yangilab, qayta urinib ko‘ring.", directory:"Mas’ullar ro‘yxati yuklanmadi.", tz:"Muddat Toshkent vaqti bilan kun oxirigacha" },
 en:{ assignee:"Assigned to", due:"Reply due", overdue:"Overdue", unassigned:"Unassigned", all:"Entire queue", save:"Save case details", saved:"Changes saved.", error:"Could not save the case. Refresh the queue and try again.", directory:"Could not load the assignee list.", tz:"Deadline is the end of the day in Tashkent" },
};
const dateInput = (value: string | null) => value ? new Date(Date.parse(value) + 5*60*60*1000).toISOString().slice(0,10) : "";
const closed = new Set(["completed","rejected","cancelled","answered"]);
const overdue = (row:Appeal) => !closed.has(row.status) && !!row.due_at && Date.parse(row.due_at) < Date.now();
const refreshLabel = {ru:"Обновить очередь",uz:"Ro‘yxatni yangilash",en:"Refresh queue"};
const statuses=["submitted","registered","assigned","in_review","clarification","answered","completed","rejected","cancelled"];
export default function StudentAppealsAdmin({locale,assistantEnabled}:{locale:string;assistantEnabled:boolean}){const tr=(text:string)=>surveyText(locale,text);const l=locale==="uz"||locale==="en"?locale:"ru",t=tx[l],s=useMemo(()=>createClient(),[]),[rows,setRows]=useState<Appeal[]>([]),[messages,setMessages]=useState<Message[]>([]),[files,setFiles]=useState<Attachment[]>([]),[selected,setSelected]=useState<Appeal|null>(null),[search,setSearch]=useState(""),[filter,setFilter]=useState(""),[editor,setEditor]=useState({appealId:"",text:"",internal:false}),[msg,setMsg]=useState("");
const q=queueCopy[l];
const [staff,setStaff]=useState<{id:string;label:string}[]>([]);
const [queue,setQueue]=useState("");
const [saving,setSaving]=useState(false);
const [date,setDate]=useState("");
const [assigned,setAssigned]=useState("");
useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/admin/appeal-queue",{signal:controller.signal}).then(async r=>{
    if(!r.ok)throw new Error();
    const result=await r.json();
    setStaff(result.staff);
  }).catch(()=>{if(!controller.signal.aborted)setMsg(queueCopy[l].directory);});
  return ()=>controller.abort();
},[l]);
const staffName=(id:string|null)=>staff.find(person=>person.id===id)?.label??(id?"—":q.unassigned);
const activeAppeal=useRef<string|null>(null), detailRequest=useRef(0);
const reply=editor.appealId===selected?.id?editor.text:"";
const internal=editor.appealId===selected?.id&&editor.internal;
function edit(text:string, isInternal=internal){if(selected)setEditor({appealId:selected.id,text,internal:isInternal})}
const load=useCallback(async()=>{
  const entries: Appeal[]=[];
  const batch=200;
  for(let start=0;;start+=batch){
    const {data,error}=await s.from("student_appeals")
      .select("*,student:survey_access_codes(participant_name,student_identifier)")
      .order("created_at",{ascending:false}).order("id",{ascending:false}).range(start,start+batch-1)
      .returns<Appeal[]>();
    if(error){setMsg(error.message);return;}
    entries.push(...data);
    if(data.length<batch){setRows(entries);return;}
  }
},[s]);
useEffect(()=>{void load()},[load]);
async function open(a:Appeal){
  const request=++detailRequest.current;
  const changed=activeAppeal.current!==a.id;
  activeAppeal.current=a.id;
  if(changed){setMessages([]);setFiles([]);setEditor({appealId:a.id,text:"",internal:false});}
  setSelected(a);
  setDate(dateInput(a.due_at));
  setAssigned(a.assigned_to??"");
  if(!a.admin_seen_at){
    try {
      const seen=await fetch("/api/admin/appeal-notifications",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:a.id})});
      if(seen.ok){
        const {appeal}=await seen.json();
        if (appeal) {
          setRows(existing=>existing.map(row=>row.id===a.id?{...row,...appeal}:row));
          if(request===detailRequest.current)setSelected(current=>current?.id===a.id?{...current,...appeal}:current);
        }
      }
    } catch { /* Reading an appeal does not depend on marking it seen. */ }
  }
  if(request!==detailRequest.current)return;
  const[{data},{data:fileRows}]=await Promise.all([s.from("student_appeal_messages").select("*").eq("appeal_id",a.id).order("created_at"),s.from("student_appeal_files").select("*").eq("appeal_id",a.id)]);
  if(request!==detailRequest.current)return;
  setMessages(data||[]);
  const attachments=await Promise.all((fileRows||[]).map(async f=>{const{data:u}=await s.storage.from("student-appeals").createSignedUrl(f.storage_path,300);return{...f,url:u?.signedUrl}}));
  if(request===detailRequest.current)setFiles(attachments);
}
async function saveStatus(){
  if(!selected || saving)return;
  const target=selected;
  setSaving(true);setMsg("");
  try{
    const response=await fetch("/api/admin/appeal-queue",{method:"PATCH",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({id:target.id, status:target.status, assignedTo:assigned, dueDate:date, expected:target.updated_at})});
    if(!response.ok)throw new Error();
    const {appeal}=await response.json();
    setRows(rows=>rows.map(row=>row.id===target.id?{...row,...appeal}:row));
    setSelected(current=>current?.id===target.id?{...current,...appeal}:current);
    setMsg(q.saved);
  }catch{setMsg(q.error);}finally{setSaving(false);}
}
async function send(){
  if(!selected||!reply.trim())return;
  const target=selected;
  const sentText=reply;
  const{data:{user}}=await s.auth.getUser();
  const{error}=await s.from("student_appeal_messages").insert({appeal_id:target.id,author_type:"admin",author_user_id:user?.id||null,body:sentText.trim(),internal});
  if(error)setMsg(error.message);else{
    setEditor(current=>current.appealId===target.id&&current.text===sentText?{...current,text:""}:current);
    if(activeAppeal.current===target.id)await open(target);
  }
}

const visible=rows.filter(a=>(!queue || (queue==="overdue"?overdue(a): queue==="unassigned"?!a.assigned_to:a.assigned_to===queue))&&(!filter||a.status===filter)&&(!search||`${a.appeal_number} ${a.subject} ${a.anonymous?"":`${a.submitter_name||""} ${a.group_name||""} ${a.student?.participant_name||""} ${a.student?.student_identifier||""}`}`.toLowerCase().includes(search.toLowerCase()))).sort((a,b)=>Number(overdue(b))-Number(overdue(a)) || (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999") || b.created_at.localeCompare(a.created_at));
return <div><header><h1 className="text-3xl font-black sm:text-4xl">{t.title}</h1><p className="mt-2 text-slate-500">{t.lead}</p></header>{msg&&<p className="mt-4 rounded-xl bg-amber-50 p-4 text-amber-900">{msg}</p>}<button className="campus-filter mt-4" type="button" disabled={saving} onClick={()=>{setMsg("");setSelected(null);activeAppeal.current=null;detailRequest.current++;void load();}}>{refreshLabel[l]}</button><div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_.85fr]"><section className="overflow-hidden rounded-3xl bg-white shadow-sm"><div className="grid gap-3 border-b p-4 sm:grid-cols-2 2xl:grid-cols-3"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t.search} className="rounded-xl border p-3"/><select value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-xl border bg-white p-3"><option value="">{t.all}</option>{statuses.map(x=><option key={x} value={x}>{appealStatusLabel(l,x)}</option>)}</select><select value={queue} aria-label={q.all} onChange={e=>setQueue(e.target.value)} className="rounded-xl border bg-white p-3">
<option value="">{q.all}</option><option value="overdue">{q.overdue}</option><option value="unassigned">{q.unassigned}</option>{staff.map(person=><option key={person.id} value={person.id}>{person.label}</option>)}</select></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b text-slate-500"><th className="p-3">{t.number}</th><th className="p-3">{t.student}</th><th className="p-3">{t.subject}</th><th className="p-3">{t.status}</th><th className="p-3">{q.assignee}</th><th className="p-3">{q.due}</th></tr></thead><tbody>{visible.map(a=><tr key={a.id} onClick={()=>void open(a)} className={`cursor-pointer border-b hover:bg-blue-50 ${selected?.id===a.id?"bg-blue-50":!a.admin_seen_at?"bg-amber-50":""}`}><td className="p-3 font-black text-blue-700"><button type="button" className="underline" onClick={event=>{event.stopPropagation();void open(a);}}>{a.appeal_number}</button>{!a.admin_seen_at&&<span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white">{tr("Новое")}</span>}</td><td className="p-3">{a.anonymous?tr("Анонимно"):a.submitter_name||a.student?.participant_name||"—"}<br/><small>{a.anonymous?"":a.group_name||a.student?.student_identifier||""}</small></td><td className="p-3 font-bold">{a.subject}</td><td className="p-3">{appealStatusLabel(l,a.status)}</td><td className="p-3">{staffName(a.assigned_to)}</td><td className="p-3">{a.due_at?new Date(a.due_at).toLocaleDateString(l,{timeZone:"Asia/Tashkent"}):"—"}
{overdue(a)&&<strong className="block text-red-700">{q.overdue}</strong>}</td></tr>)}</tbody></table></div></section><section className="rounded-3xl bg-white p-5 shadow-sm">{selected?<><div className="flex justify-between gap-2"><div><b className="text-blue-700">{selected.appeal_number}</b><h2 className="mt-1 text-xl font-black">{selected.subject}</h2><p className="mt-2 text-sm text-slate-500">{selected.anonymous?tr("Анонимное обращение"):`${selected.submitter_name||selected.student?.participant_name||"—"}${selected.group_name?` · ${selected.group_name}`:""}`} {!selected.anonymous&&selected.contact_value?` · ${selected.contact_type==="phone"?tr("Телефон"):selected.contact_type==="email"?tr("Электронная почта"):"Telegram"}: ${selected.contact_value}`:""}</p></div>{selected.confidential&&<span className="text-sm font-bold text-red-700">🔒 {t.conf}</span>}</div><p className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-4">{selected.body}</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm font-semibold">{t.status}<select value={selected.status} onChange={e=>setSelected({...selected,status:e.target.value})} className="min-w-0 flex-1 rounded-xl border bg-white p-3">{statuses.map(x=><option key={x} value={x}>{appealStatusLabel(l,x)}</option>)}</select></label>
<label className="grid gap-1 text-sm font-semibold">{q.assignee}<select value={assigned} onChange={e=>setAssigned(e.target.value)} className="min-w-0 rounded-xl border bg-white p-3">
<option value="">{q.unassigned}</option>{assigned&&!staff.some(p=>p.id===assigned)&&<option value={assigned}>{staffName(assigned)}</option>}
{staff.map(person=><option key={person.id} value={person.id}>{person.label}</option>)}</select></label>
<label className="grid gap-1 text-sm font-semibold">{q.due}<input type="date" value={date} onChange={e=>setDate(e.target.value)} className="rounded-xl border bg-white p-3"/><span className="text-xs text-slate-600">{q.tz}</span></label>
<button type="button" disabled={saving} onClick={()=>void saveStatus()} className="self-start rounded-xl bg-emerald-700 p-3 font-bold text-white disabled:opacity-60">{q.save}</button></div>{files.length>0&&<div className="mt-4 flex flex-wrap gap-2">{files.map(f=><a key={f.id} href={f.url||""} target="_blank" className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-bold">📎 {f.original_name}</a>)}</div>}<h3 className="mt-6 font-black">{t.history}</h3><div className="mt-3 max-h-80 space-y-2 overflow-auto">{messages.map(m=><div key={m.id} className={`rounded-xl p-3 ${m.internal?"bg-amber-50":"bg-slate-50"}`}><b>{m.internal?t.internal:m.author_type==="admin"?tr("Администратор"):tr("Студент")}</b><p className="whitespace-pre-wrap">{m.body}</p></div>)}</div>{assistantEnabled&&<AppealReplyDraft key={selected.id} appealId={selected.id} locale={l} preferredLocale={selected.preferred_locale} category={selected.category} status={selected.status} hasReply={!!reply.trim()} onInsert={text=>edit(reply.trim()?`${reply.trimEnd()}\n\n${text}`:text)}/>}<textarea aria-label={t.message} value={reply} onChange={e=>edit(e.target.value)} placeholder={t.message} className="mt-4 min-h-28 w-full rounded-xl border p-3"/><label className="mt-2 flex gap-2 text-sm font-bold"><input type="checkbox" checked={internal} onChange={e=>edit(reply,e.target.checked)}/>{t.internal}</label><button onClick={()=>void send()} className="mt-3 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white">{t.send}</button></>:<p className="p-8 text-center text-slate-500">{t.select}</p>}</section></div><AnnouncementForm locale={l}/></div>}
function AnnouncementForm({locale:l}:{locale:"ru"|"uz"|"en"}){const t=tx[l],s=useMemo(()=>createClient(),[]),[f,setF]=useState({title_ru:"",title_uz:"",title_en:"",body_ru:"",body_uz:"",body_en:"",priority:"normal"}),[msg,setMsg]=useState("");async function publish(){const{data:{user}}=await s.auth.getUser();const{error}=await s.from("student_announcements").insert({...f,target_type:"all",created_by:user?.id||null});setMsg(error?error.message:"✓");if(!error)setF({...f,title_ru:"",title_uz:"",title_en:"",body_ru:"",body_uz:"",body_en:""})}return <section className="mt-6 rounded-3xl bg-white p-5 shadow-sm"><h2 className="text-xl font-black">{t.announcement}</h2><div className="mt-4 grid gap-3 lg:grid-cols-3">{(["ru","uz","en"] as const).map(x=><div key={x} className="space-y-2"><input value={f[`title_${x}`]} onChange={e=>setF({...f,[`title_${x}`]:e.target.value})} placeholder={`${t.titles} ${x.toUpperCase()}`} className="w-full rounded-xl border p-3"/><textarea value={f[`body_${x}`]} onChange={e=>setF({...f,[`body_${x}`]:e.target.value})} placeholder={`${t.bodies} ${x.toUpperCase()}`} className="w-full rounded-xl border p-3"/></div>)}</div><button onClick={()=>void publish()} className="mt-3 rounded-xl bg-violet-700 px-5 py-3 font-bold text-white">{t.publish}</button>{msg&&<span className="ml-3 text-sm">{msg}</span>}</section>}
