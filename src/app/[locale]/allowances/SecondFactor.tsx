"use client";
import { useState, useTransition } from "react";
import { startTotp } from "./actions";
import { type Language, translator } from "@/lib/allowance/text";

export function SecondFactor({locale,action}: {locale:Language; action:(form:FormData)=>Promise<void>}) {
  const t = translator(locale);
  const [factor,setFactor] = useState<{id:string;secret:string}>();
  const [error,setError] = useState(false);
  const [pending,start] = useTransition();
  return <section className="campus-card">
    <h2 className="mb-3 text-xl font-bold">{t("mfa")}</h2>
    {error && <p role="alert">{t("mfaError")}</p>}
    {!factor ? <button type="button" className="rounded-xl border p-3" disabled={pending} onClick={() => start(async () => {
      try {
        const data = await startTotp();
        if ("id" in data && data.id) { setFactor({id:data.id,secret:data.secret}); setError(false); }
        else setError(true);
      } catch { setError(true); }
    })}>{t("mfaBegin")}</button> : <form action={action} className="space-y-3">
      <input type="hidden" name="factor" value={factor.id} />
      {factor.secret && <div><p>{t("mfaSecret")}</p><code className="break-all text-lg">{factor.secret}</code></div>}
      <label className="grid gap-1">{t("mfaCode")}<input className="rounded-xl border bg-transparent p-3" name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} /></label>
      <button className="rounded-xl bg-blue-700 px-4 py-2 text-white" name="action" value="mfa">{t("verify")}</button>
    </form>}
  </section>;
}
