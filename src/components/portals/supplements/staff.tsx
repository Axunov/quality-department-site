import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import type { Profile, Run } from "@/lib/supplements/workspace-types";
import { Button, handleForm } from "./form-parts";

export function People({ locale, users, run, busy }: { locale: SupplementLocale; users: Profile[]; run: Run; busy: boolean }) {
  const t = getSupplementCopy(locale);
  return <details className="evaluation-item evaluation-stack"><summary>{t("staff")} · {users.length}</summary>
    <div className="evaluation-stack">{users.map(person => <form key={person.id + person.role + String(person.active)} className="evaluation-item"
      onSubmit={handleForm(data => run("person", { person:person.id, role:"teacher", active:data.has("active") }))}>
      <strong>{person.name}</strong> <span className="portal-muted">{person.department} · {person.email}</span>
      {person.role === "admin" ? <p>{t("admin")}</p> : <div className="ranking-row evaluation-stack">
        <span>{t("teacher")}</span>
        <label className="evaluation-check"><input type="checkbox" name="active" defaultChecked={person.role === "teacher" && person.active} />{t("enabled")}</label>
        <Button primary disabled={busy}>{t("save")}</Button>
      </div>}
    </form>)}</div>
  </details>;
}
