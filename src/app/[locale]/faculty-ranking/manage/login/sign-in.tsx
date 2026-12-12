"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "@/i18n/routing";
import { rankingCopy } from "@/lib/faculty-ranking/copy";
import type { SupplementLocale } from "@/lib/supplements/copy";
import { portalUi } from "@/components/portals/styles";

export function StaffSignIn({locale}:{locale:SupplementLocale}) {
  const t=rankingCopy[locale];
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [failed,setFailed]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields=new FormData(event.currentTarget);
    setBusy(true);setFailed(false);
    try {
      const client=createClient();
      const {error}=await client.auth.signInWithPassword({
        email:String(fields.get("email")??"").trim(),
        password:String(fields.get("password")??""),
      });
      if(error) throw error;
      router.replace("/faculty-ranking/manage");
      router.refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return <form className="grid gap-3" onSubmit={submit}>
    <p className={portalUi.muted}>{t.signHelp}</p>
    <label className={portalUi.field}>{t.email}<input name="email" type="email" autoComplete="username" required /></label>
    <label className={portalUi.field}>{t.password}<input name="password" type="password" autoComplete="current-password" required /></label>
    {failed&&<p role="alert">{t.invalid}</p>}
    <button className={portalUi.primary} disabled={busy}>{t.enter}</button>
  </form>;
}
