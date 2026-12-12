"use client";

import { Link } from "@/i18n/routing";

import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { areaRole, portalPath, portalRoute, type PortalArea } from "@/lib/supplements/portal";
import { getSupplementCopy, type CopyKey, type SupplementLocale } from "@/lib/supplements/copy";
import { staffRoles } from "@/lib/supplements/workspace-types";
import { Button, Field, formString, handleForm } from "./form-parts";
import { supplementStyles as styles } from "@/components/portals/styles";

export function AuthForm({ client, locale, area, recovery, busy, onAuth, authResult, onRecovered }: {
  client: SupabaseClient; locale: SupplementLocale; area: PortalArea; recovery: boolean; busy: boolean;
  onAuth: (action: () => Promise<void>, message?: CopyKey) => Promise<boolean>;
  authResult: (res: Promise<{ error: unknown }>) => Promise<void>;
  onRecovered: () => void;
}) {
  const t = getSupplementCopy(locale);
  const [mode, setMode] = useState<"reset" | "signUp" | "signIn">(area === "registration" ? "signUp" : "signIn");
  const staffSignup = staffRoles.some(role => role === areaRole[area]);
  return <div className={styles.stack}>
    <form className={styles.stack} onSubmit={handleForm(data => onAuth(async () => {
      const email = formString(data, "email").trim();
      const password = formString(data, "password");
      const redirectTo = location.origin + portalPath(locale, area === "registration" ? "teacher" : area);
      if (recovery) {
        await authResult(client.auth.updateUser({ password }));
        onRecovered();
      } else if (mode === "signUp") await authResult(client.auth.signUp({ email, password, options:{ emailRedirectTo:redirectTo } }));
      else if (mode === "reset") await authResult(client.auth.resetPasswordForEmail(email, { redirectTo }));
      else await authResult(client.auth.signInWithPassword({ email, password }));
    }, recovery ? "ok" : ({ signIn: undefined, signUp: "signupNext", reset: "checkEmail" } as const)[mode]))}>
      <div className={styles.grid}>
        {!recovery && <Field label={t("email")}><input name="email" type="email" autoComplete="email" maxLength={254} required /></Field>}
        {(recovery || mode !== "reset") && <Field label={t("password")}>
          <input name="password" type="password" autoComplete={recovery || mode === "signUp" ? "new-password" : "current-password"}
            minLength={recovery || mode === "signUp" ? 10 : undefined} maxLength={128} required />
        </Field>}
      </div>
      <Button primary disabled={busy}>{t(recovery ? "newPassword" : mode)}</Button>
    </form>
    {!recovery && area === "registration" && <Link className={styles.textLink} href={portalRoute("teacher")}>{t("signIn")}</Link>}
    {!recovery && area !== "registration" && <div className={styles.row}>
      {mode === "signIn" ? <>
        {staffSignup && <Button disabled={busy} onClick={() => setMode("signUp")}>{t("signUp")}</Button>}
        <Button disabled={busy} onClick={() => setMode("reset")}>{t("reset")}</Button>
      </> : <Button disabled={busy} onClick={() => setMode("signIn")}>{t("signIn")}</Button>}
    </div>}
  </div>;
}
