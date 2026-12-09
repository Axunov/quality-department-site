"use server";
import { redirect, notFound } from "next/navigation";
import { allowanceAuth, allowanceContext, allowanceDb, bucket, enabled, isStaff, maxPdf, origin, uuid } from "@/lib/allowance/server";
import { language } from "@/lib/allowance/text";

const value = (form: FormData, key: string, limit = 140) => {
  const field = form.get(key);
  return typeof field === "string" && field.length <= limit ? field.trim() : "";
};
export async function allow(locale: string, form: FormData) {
  if (!enabled()) notFound();
  const lang = language(locale);
  const path = `/${lang}/allowances`;
  const idField = value(form,"id",36);
  const id = uuid.test(idField) ? idField : null;
  const to = (notice?: string, selected?: string | null): never => {
    const query = new URLSearchParams();
    if (notice) query.set("notice",notice);
    if (selected) query.set("case", selected);
    redirect(path+(query.size ? `?${query}` : ""));
  };
  const action = value(form,"action",24);
  if (action === "login" || action === "signup" || action === "logout") {
    const auth = await allowanceAuth();
    if (action === "logout") { await auth.auth.signOut({scope:"local"}); return to(); }
    const email = value(form,"email",254);
    const pass = form.get("password");
    if (!email || typeof pass !== "string" || pass.length > 128 || (action === "signup" && pass.length < 12)) return to("credentials");
    if (action === "signup") {
      const emailRedirectTo = new URL(`/api/allowances/confirm?lang=${lang}`,origin()).toString();
      const { error } = await auth.auth.signUp({email,password:pass,options:{emailRedirectTo}});
      return to(error ? "authError" : "checkEmail");
    }
    const {error} = await auth.auth.signInWithPassword({email,password:pass});
    return to(error ? "authError" : undefined);
  }
  const {auth,user,member,mfa} = await allowanceContext();
  if (!user) return to("authError");
  if (action === "mfa") {
    if (!isStaff(member?.role)) return to("forbidden");
    const factorId = value(form,"factor",36);
    const code = value(form,"code",6);
    if (!uuid.test(factorId) || !/^\d{6}$/.test(code)) return to("mfaError");
    const {error} = await auth.auth.mfa.challengeAndVerify({factorId,code});
    return to(error ? "mfaError" : undefined);
  }
  if ((isStaff(member?.role) && !mfa) || (action === "enroll" ? !!member : !member)) return to("forbidden");
  if (!["enroll","role","create","edit","file","remove","submit","return","recommend","approve","decline","record"].includes(action)) return to("forbidden");
  if (!["enroll","create"].includes(action) && !id) return to("invalid");
  const db = allowanceDb();
  const p: Record<string,string> = {};
  for (const key of ["name","department","degree","rank","evidence","note","role","ref","date","from","to","percent","kind","verified","employeeRef"]) {
    p[key] = value(form,key,key === "evidence" || key === "note" ? 2500 : 140);
  }
  p.actorRole = member?.role ?? "";
  if (action === "remove") {
    p.file = value(form,"fileId",36);
    if (!uuid.test(p.file)) return to("invalid",id);
  }
  if (["approve","decline"].includes(action)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) return to("invalid",id);
    if (action === "approve") {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(p.from) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(p.to) ||
          !/^\d{1,2}(?:\.\d{1,2})?$/.test(p.percent)) return to("invalid",id);
      p.from += "-01";
      p.to += "-01";
    }
  }
  let upload: string | undefined;
  if (action === "file") {
    if (member?.role !== "teacher" || !["degree","rank","submission","evidence"].includes(p.kind)) return to("forbidden",id);
    const {data: target} = await db.from("allowance_cases").select("id").eq("id",id!).eq("owner_id",user.id).in("state",["returned","draft"]).maybeSingle();
    if (!target) return to("forbidden",id);
    const file = form.get("pdf");
    if (!(file instanceof File) || file.size<8 || file.size>maxPdf || file.type!=="application/pdf" ||
        await file.slice(0,5).text() !== "%PDF-") return to("pdfError",id);
    p.file = crypto.randomUUID();
    upload = `${id}/${p.file}.pdf`;
    const { error } = await db.storage.from(bucket).upload(upload,file,{contentType:"application/pdf",upsert:false});
    if (error) return to("pdfError",id);
  }
  const {data,error} = await db.rpc("allowance_apply",{p_actor:user.id,p_action:action,p_id:id,p});
  if (error) {
    if (upload) await db.storage.from(bucket).remove([upload]);
    const notice = error.code === "22023" ? "incomplete" : error.code === "22003" ? "capError"
      : error.code === "42501" ? "forbidden" : "invalid";
    return to(notice, action === "role" ? null : id);
  }
  if (action === "remove") await db.storage.from(bucket).remove([`${id}/${p.file}.pdf`]);
  return to("saved",action === "create" ? data : action === "enroll" || action === "role" ? null : id);
}

export async function startTotp() {
  if (!enabled()) return {error:true} as const;
  const {auth,member,mfa} = await allowanceContext();
  if (!isStaff(member?.role) || mfa) return {error:true} as const;
  const {data: known, error: listError} = await auth.auth.mfa.listFactors();
  if (listError || !known) return {error:true} as const;
  if (known.totp.length) return {id:known.totp[0].id,secret:""} as const;
  // An abandoned enrollment carries no verified factor and can be rotated.
  for (const factor of known.all.filter((f) => f.factor_type === "totp" && f.status === "unverified")) {
    const {error} = await auth.auth.mfa.unenroll({factorId:factor.id});
    if (error) return {error:true} as const;
  }
  const {data,error} = await auth.auth.mfa.enroll({factorType:"totp",issuer:"Quality Department – Allowances"});
  if (error) return {error:true} as const;
  return {id:data.id,secret:data.totp.secret} as const;
}
