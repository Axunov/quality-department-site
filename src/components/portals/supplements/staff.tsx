import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import { supplementStyles as styles } from "@/components/portals/styles";
import { staffRoles, type Profile, type Run, type StaffEnrollment } from "@/lib/supplements/workspace-types";
import { Button, Field, formString, handleForm } from "./form-parts";
type Copy = ReturnType<typeof getSupplementCopy>;

export function StaffEnrollmentForm({ t, entries, run, busy }: { t: Copy; entries: StaffEnrollment[]; run: Run; busy: boolean }) {
  return <section className={styles.item}>
    <h3>{t("staffEnrollment")}</h3>
    <p className={styles.help}>{t("staffEnrollmentHelp")}</p>
    <form className={styles.stack} onSubmit={handleForm(data => run("staff_enroll", {
      email:formString(data, "email"), role:formString(data, "role"),
    }))}>
      <div className={styles.grid}>
        <Field label={t("email")}><input name="email" type="email" maxLength={254} required /></Field>
        <Field label={t("staffRole")}><select name="role">
          {staffRoles.map(role => <option key={role} value={role}>{t(role)}</option>)}
        </select></Field>
      </div>
      <Button primary disabled={busy}>{t("save")}</Button>
    </form>
    {entries.length > 0 && <ul className={styles.stack}>{entries.map(entry => <li className={styles.row} key={entry.email}>
      <span>{entry.email} · {t(entry.role)}</span>
      <Button disabled={busy} onClick={() => void run("staff_cancel", { email:entry.email })}>{t("staffCancel")}</Button>
    </li>)}</ul>}
  </section>;
}

export function People({ locale, users, run, busy }: { locale: SupplementLocale; users: Profile[]; run: Run; busy: boolean }) {
  const t = getSupplementCopy(locale);
  return <details className={`${styles.item} ${styles.stack}`}><summary>{t("staff")} · {users.length}</summary>
    <div className={styles.stack}>{users.map(person => <form key={person.id + person.role + String(person.active)} className={styles.item}
      onSubmit={handleForm(data => run("person", { person:person.id, role:formString(data,"role"), active:data.has("active") }))}>
      <strong>{person.name}</strong> <span className={styles.help}>{person.department} · {person.email}</span>
      {person.role === "admin" ? <p>{t("admin")}</p> : <div className={`${styles.row} ${styles.stack}`}>
        <Field label={t("account")}><select name="role" defaultValue={person.role}>
          {(["teacher","expert","council","accountant"] as const).map(role => <option key={role} value={role}>{t(role)}</option>)}
        </select></Field>
        <label className={styles.check}><input type="checkbox" name="active" defaultChecked={person.active} />{t("enabled")}</label>
        <Button primary disabled={busy}>{t("save")}</Button>
      </div>}
    </form>)}</div>
  </details>;
}
