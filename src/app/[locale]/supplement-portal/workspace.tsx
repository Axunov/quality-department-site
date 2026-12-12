"use client";

import { ExternalLink, Inbox, RefreshCw, Search, Settings2 } from "lucide-react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { academicYear, allowedScoreChoices, evidenceUploads, facultyRubric, facultyBreakdown, maxFacultyScore, totalFacultyScore, type Scores } from "@/lib/supplements/faculty";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { areaRole, portalAreas, portalPath, type PortalArea } from "@/lib/supplements/portal";
import { getSupplementCopy, portalText, type CopyKey, type SupplementLocale } from "@/lib/supplements/copy";
import { detectEvidenceFile, documentAccept } from "@/lib/supplements/documents";
import { CriterionChecklist, SectionCards, type Criterion } from "./document-checklist";
import { supplementStyles as styles } from "@/components/portals/styles";

type Copy = ReturnType<typeof getSupplementCopy>;
type Role = "teacher" | "admin" | "expert" | "council" | "accountant";
const staffRoles = ["expert", "council", "accountant"] as const;
type StaffRole = typeof staffRoles[number];
type StaffEnrollment = { email: string; role: StaffRole };
type Status = "draft" | "submitted" | "revision" | "reviewed" | "approved" | "denied";
type Profile = { id: string; name: string; department: string; role: Role; active: boolean; email?: string };
type Evidence = { criterion: string; note: string; documents: string[] };
type ReviewDraft = {
  scores: Scores; breakdown: Scores; survey: boolean; defense_bonus: number; award_bonus: number; note: string; ref: string;
  editor?: string; updated_at?: string;
};
const emptyReview: ReviewDraft = {scores:{},breakdown:{},survey:true,defense_bonus:0,award_bonus:0,note:"",ref:""};
type Application = {
  id: string; owner_id: string; name: string; department: string; faculty: string; position: string; academic_year: string;
  status: Status; evidence: Evidence[]; experts: string[]; history: { action: string; created_at: string; previous_decision_ref?: string | null }[];
  reviewer_name?: string | null; review_ref: string | null; review_note: string | null; scores: Scores | null; total: number | null;
  defense_bonus: number | null; award_bonus: number | null;
  can_claim?: boolean; approved_summary?: boolean; review_version?: number; review_draft?: ReviewDraft | null; can_finalize?: boolean; booked_at?: string | null; decision_by?: string | null; decision_ref: string | null; decision_note: string | null; booked_ref: string | null;
};
type Payment = Pick<Application, "id" | "name" | "department" | "academic_year" | "total" | "decision_ref" | "booked_ref">;
type State = { registration_role?: StaffRole | null; staff_enrollments?: StaffEnrollment[]; profile: Profile | null; staff_email_confirmation_required?: boolean; people: Profile[]; applications: Application[]; payments: Payment[] };
type Run = (command: string, data?: Record<string, unknown>) => Promise<void>;
type Submit = (data: FormData) => void | Promise<void>;
type Upload = (app: Application, files: File[]) => Promise<string[]>;
const bucket = evidenceUploads;
const failures: CopyKey[] = ["access_denied", "invalid_input", "invalid_file", "missing_documents", "missing_reference", "invalid_score", "duplicate_year", "fileError", "authError", "emailUnconfirmed", "mailRestricted", "mailRateLimited", "invalidCredentials", "stale_review"];
const actions: Record<string, CopyKey> = { create:"create", claim:"claimReview", reopen_review:"reopenReview", release_review:"releaseReview", save_review:"reviewDraftSaved", evidence:"attach", remove_file:"remove_evidence", submit:"submitted", assign:"assign", review:"reviewed", revision:"revision", approve:"approved", deny:"denied", book:"booked", case_details:"profile_case" };
const dateLocale = { ru:"ru-RU", uz:"uz-Latn-UZ", en:"en-GB" };
const formatDate = (value: string, locale: SupplementLocale) =>
  new Intl.DateTimeFormat(dateLocale[locale], {dateStyle:"medium", timeZone:"Asia/Tashkent"}).format(new Date(value));
const formString = (data: FormData, key: string) => String(data.get(key) ?? "");
const handleForm = (submit: Submit) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  void submit(new FormData(event.currentTarget, event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : undefined));
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}>{label}{children}</label>;
}
function Button({ children, primary, disabled, value, name, onClick, pressed }: {
  children: ReactNode; primary?: boolean; disabled?: boolean; value?: string; name?: string; onClick?: () => void; pressed?: boolean;
}) {
  return <button type={onClick ? "button" : "submit"} name={name} value={value} aria-pressed={pressed}
    className={`${styles.button} ${primary ? styles.primary : ""}`} disabled={disabled} onClick={onClick}>{children}</button>;
}
export function Workspace({ locale, url, publishableKey, area }: { locale: SupplementLocale; url: string; publishableKey: string; area: PortalArea }) {
  const t = getSupplementCopy(locale);
  const copy = portalText[locale];
  const client = useMemo(() => createClient(url, publishableKey, {
    auth: { storageKey: "okko-faculty-evaluation-auth", flowType: "implicit" },
  }), [url, publishableKey]);
  const [identity, setIdentity] = useState<string | null | undefined>(undefined);
  const [state, setState] = useState<State | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<CopyKey | null>(null);
  const [error, setError] = useState<CopyKey | null>(null);
  const [selected, setSelected] = useState("");
  const [reviewReset, setReviewReset] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "">("");
  const refreshTicket = useRef(0);
  const activeIdentity = useRef<string | null>(null);
  const actionLock = useRef(false);

  const rpc = useCallback(async (op: string, p: Record<string, unknown> = {}) => {
    const { data, error } = await client.rpc("faculty_evaluation", { op, p });
    if (error) throw new Error(error.message);
    return data;
  }, [client]);

  const role = areaRole[area];
  const refresh = useCallback(async (user: string) => {
    const ticket = ++refreshTicket.current;
    const next: State = await rpc("state", { scope: role });
    if (ticket === refreshTicket.current && activeIdentity.current === user) setState(next);
  }, [rpc, role]);

  useEffect(() => {
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      const user = session?.user.id ?? null;
      if (activeIdentity.current !== user) {
        setState(null);
        setSelected("");
      }
      activeIdentity.current = user;
      setIdentity(user);
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (identity) void refresh(identity).catch(() => {
      if (activeIdentity.current === identity) setError("failed");
    });
  }, [identity, refresh]);

  useEffect(() => {
    if (!identity || recovery || area === "registration") return;
    const sync = () => {
      if (document.visibilityState === "visible" && !actionLock.current) void refresh(identity).catch(() => {});
    };
    const timer = window.setInterval(sync, 15000);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [identity, recovery, area, refresh]);

  async function work(action: () => Promise<void>, message?: CopyKey) {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      if (message) setNotice(message);
    } catch (problem) {
      const key = problem instanceof Error ? problem.message : "";
      setError(failures.find(failure => failure === key) ?? "failed");
      if (identity && (key === "stale_review" || key === "access_denied")) await refresh(identity).catch(() => {});
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function mutate(op: string, data?: Record<string, unknown>) {
    const result = await rpc(op, data);
    if (op === "create" && result?.id) setSelected(result.id);
    if (identity) await refresh(identity);
    if (op === "save_review") setReviewReset(previous => previous + 1);
  }
  const run: Run = (op, data) => work(() => mutate(op, data), op === "save_review" ? "reviewDraftSaved" : "ok");
  const upload: Upload = async (app, files) => {
    if (!files.length || files.length > 5) throw new Error("fileError");
    const validated = await Promise.all(files.map(async file => {
      const format = await detectEvidenceFile(file);
      if (!format) throw new Error("fileError");
      return { file, format };
    }));
    const paths = [];
    for (const { file, format } of validated) {
      const path = `${app.owner_id}/${app.id}/${crypto.randomUUID()}.${format.extension}`;
      const { error } = await client.storage.from(bucket).upload(path, file, { contentType:format.mime, upsert:false, cacheControl:"0" });
      if (error) throw new Error("invalid_file");
      paths.push(path);
    }
    return paths;
  };
  const open = (file: string, preview = false) => work(async () => {
    const { data, error } = await client.storage.from(bucket).createSignedUrl(file, 30,
      preview ? undefined : { download:"evidence." + (file.split(".").at(-1) ?? "pdf") });
    if (error) throw new Error("invalid_file");
    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.rel = "noopener noreferrer";
    if (preview) link.target = "_blank";
    link.click();
  });
  const authResult = async (response: Promise<{ error: unknown }>) => {
    const { error } = await response;
    if (!error) return;
    const code = typeof error === "object" && "code" in error ? error.code : undefined;
    if (code === "email_address_not_authorized") throw new Error("mailRestricted");
    if (code === "invalid_credentials") throw new Error("invalidCredentials");
    if (code === "email_not_confirmed") throw new Error("emailUnconfirmed");
    if (code === "over_email_send_rate_limit") throw new Error("mailRateLimited");
    throw new Error("authError");
  };
  const status = error ? <p className={styles.error} role="alert">{error === "missing_documents" ? facultyCopy[locale].noEvidence : t(error)}</p>
    : notice ? <p className={styles.notice} role="status">{t(notice)}</p> : null;
  const accountRole = state?.profile?.role ?? state?.registration_role;
  const ownArea = accountRole && portalAreas.find(candidate => candidate !== "registration" && areaRole[candidate] === accountRole);
  const wrongArea = role !== "teacher" && state?.profile?.active && state.profile.role !== role;
  let content: ReactNode;
  if (identity === undefined) content = <p>{t("loading")}</p>;
  else if (!identity || recovery) content = <AuthForm client={client} locale={locale} area={area} recovery={recovery} busy={busy}
    onAuth={work} authResult={authResult} onRecovered={() => setRecovery(false)} />;
  else if (!state) content = error
    ? <Button onClick={() => void work(() => refresh(identity))} disabled={busy}>{t("retry")}</Button>
    : <p>{t("loading")}</p>;
  else if (wrongArea) content = <div className={styles.stack}>
    <p className={styles.notice}>{copy.roleMismatch}</p>
    {ownArea && <a className={styles.textLink} href={portalPath(locale, ownArea)}>{copy[ownArea]}</a>}
  </div>;
  else if (role !== "teacher" && accountRole !== role) content = <div className={styles.stack}>
    <p className={styles.notice}>{t("staffAccessMissing")}</p>
    <a className={styles.textLink} href={portalPath(locale, ownArea ?? "teacher")}>{copy[ownArea ?? "teacher"]}</a>
    <Button disabled={busy} onClick={() => void work(() => refresh(identity))}>{t("retry")}</Button>
  </div>;
  else if (!state.profile) content = <form className={styles.stack} onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run("onboard", { name: formString(data, "name"), department: formString(data, "department") });
  }}>
    <div className={styles.grid}>
      <Field label={t("fullName")}><input name="name" autoComplete="name" minLength={3} maxLength={160} required /></Field>
      <Field label={t("department")}><input name="department" minLength={2} maxLength={160} required /></Field>
    </div><Button primary disabled={busy}>{t("activate")}</Button>
  </form>;
  else if (!state.profile.active) content = <p className={styles.notice}>{t("pending")}</p>;
  else if (area === "registration") content = <a className={styles.textLink} href={portalPath(locale, ownArea ?? "teacher")}>{copy[ownArea ?? "teacher"]}</a>;
  else if (state.staff_email_confirmation_required) content = <p className={styles.notice}>{t("emailUnconfirmed")}</p>;
  else {
    const profile = state.profile;
    const applications = state.applications;
    const app = applications.find(item => item.id === selected);
    const needle = query.trim().toLocaleLowerCase(locale);
    const filtered = applications.filter(item => (!statusFilter || item.status === statusFilter)
      && [item.name,item.faculty,item.department,item.academic_year].join(" ").toLocaleLowerCase(locale).includes(needle));
    const displayed = app;
    const pendingCount = applications.filter(item => item.status === "submitted" || item.status === "reviewed").length;
    content = <>
      <div className={styles.workspaceIdentity}>
        <div><strong>{profile.name}</strong><p>{profile.department}</p></div>
        <span>{t(role)}</span>
      </div>
      {role === "admin" && <details className={styles.workspaceSettings}>
        <summary><Settings2 size={18} aria-hidden />{t("staff")}</summary>
        <StaffEnrollmentForm t={t} entries={state.staff_enrollments ?? []} run={run} busy={busy} />
        <People locale={locale} users={state.people} run={run} busy={busy} />
      </details>}
      {role === "accountant" && <Accounting locale={locale} payments={state.payments} run={run} busy={busy} />}
      {role !== "accountant" && <div className={styles.workspaceGrid}>
        <aside className={styles.registry}>
          <div className={styles.registryHeading}>
            <h3>{t(role === "teacher" ? "mine" : "cases")}</h3>
            <button className={styles.iconButton} type="button" aria-label={t("refreshRegistry")} title={t("refreshRegistry")}
              disabled={busy} onClick={() => void work(() => refresh(identity))}><RefreshCw size={16} aria-hidden /></button>
          </div>
          {role === "teacher" ? <button type="button" className={`${styles.button} ${styles.primary} ${styles.caseButton}`}
            aria-pressed={selected === "new"} onClick={() => setSelected("new")}>{t("newCase")}</button> : <>
            <p className={styles.registryCount}>{t("registryOpen")} <strong>{pendingCount}</strong></p>
            <label className={styles.registrySearch}><Search size={16} aria-hidden />
              <input type="search" aria-label={t("searchCases")} placeholder={t("searchCases")} value={query}
                onChange={event => {setQuery(event.target.value);setSelected("");}} />
            </label>
            <Field label={t("filterStatus")}><select value={statusFilter} onChange={event => {
              setStatusFilter(event.target.value as Status | "");setSelected("");
            }}>
              <option value="">{t("allStatuses")}</option>
              {(["submitted","reviewed","revision","approved","denied"] as const).map(status => <option key={status} value={status}>{t(status)}</option>)}
            </select></Field>
          </>}
          {!filtered.length && <p className={styles.help}>{t("noCases")}</p>}
          {filtered.map(item => <button type="button" key={item.id} className={styles.registryCase}
            aria-pressed={selected !== "new" && displayed?.id === item.id} onClick={() => setSelected(item.id)}>
            <strong>{item.owner_id !== profile.id ? item.name : item.academic_year}</strong>
            <span>{item.can_claim ? t("sharedQueue") : item.review_draft ? t("reviewDraftSaved") : t(item.status)}</span>
          </button>)}
        </aside>
        <div className={styles.workspaceDetail}>
          {selected === "new" && role === "teacher" ? <NewApplication locale={locale} run={run} busy={busy} />
            : displayed ? <Dossier key={displayed.id + displayed.status + String(reviewReset)} app={displayed} profile={profile} people={state.people}
              locale={locale} busy={busy} run={run} upload={upload} open={open}
              transact={(op, build) => work(async () => mutate(op, await build()), "ok")} />
              : <div className={styles.workspaceEmpty}><Inbox size={27} aria-hidden />{t("chooseCase")}</div>}
        </div>
      </div>}
    </>;
  }
  return <section className={styles.panel} id="supplement-account" aria-busy={busy}>
    <div className={styles.row}>
      <h2>{state?.profile?.active && !wrongArea ? t(role) : t("account")}</h2>
      {identity && <Button disabled={busy} onClick={() => void work(async () => {
        await authResult(client.auth.signOut({ scope:"local" }));
        setRecovery(false);
      })}>{t("signOut")}</Button>}
    </div>
    {status}{content}
  </section>;
}

function AuthForm({ client, locale, area, recovery, busy, onAuth, authResult, onRecovered }: {
  client: SupabaseClient; locale: SupplementLocale; area: PortalArea; recovery: boolean; busy: boolean;
  onAuth: (action: () => Promise<void>, message?: CopyKey) => Promise<void>;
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
    {!recovery && area === "registration" && <a className={styles.textLink} href={portalPath(locale, "teacher")}>{t("signIn")}</a>}
    {!recovery && area !== "registration" && <div className={styles.row}>
      {mode === "signIn" ? <>
        {staffSignup && <Button disabled={busy} onClick={() => setMode("signUp")}>{t("signUp")}</Button>}
        <Button disabled={busy} onClick={() => setMode("reset")}>{t("reset")}</Button>
      </> : <Button disabled={busy} onClick={() => setMode("signIn")}>{t("signIn")}</Button>}
    </div>}
  </div>;
}

function StaffEnrollmentForm({ t, entries, run, busy }: { t: Copy; entries: StaffEnrollment[]; run: Run; busy: boolean }) {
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

function People({ locale, users, run, busy }: { locale: SupplementLocale; users: Profile[]; run: Run; busy: boolean }) {
  const t = getSupplementCopy(locale);
  return <details className={`${styles.item} ${styles.stack}`}><summary>{t("staff")} · {users.length}</summary>
    <div className={styles.stack}>{users.map(person => <form key={person.id + person.role + String(person.active)} className={styles.item}
      onSubmit={handleForm(data => run("person", { person:person.id, role:data.get("role"), active:data.has("active") }))}>
      <strong>{person.name}</strong> <span className={styles.help}>{person.department} · {person.email}</span>
      {person.role === "admin" ? <p>{t("admin")}</p> : <div className={`${styles.row} ${styles.stack}`}>
        <Field label={t("account")}><select name="role" defaultValue={person.role}>
          {(["teacher","expert","council","accountant"] as const).map(role => <option key={role} value={role}>{t(role)}</option>)}
        </select></Field>
        <label className={styles.check}><input type="checkbox" name="active" defaultChecked={person.active} />{t("enabled")}</label>
        <Button disabled={busy}>{t("save")}</Button>
      </div>}
    </form>)}</div>
  </details>;
}


function CaseFields({ locale, app }: { locale: SupplementLocale; app?: Application }) {
  const t = facultyCopy[locale];
  return <div className={styles.grid}>
    <Field label={t.faculty}><input name="faculty" defaultValue={app?.faculty} minLength={2} maxLength={160} required /></Field>
    <Field label={t.position}><input name="position" defaultValue={app?.position} minLength={2} maxLength={160} required /></Field>
  </div>;
}

function NewApplication({ locale, run, busy }: { locale: SupplementLocale; run: Run; busy: boolean }) {
  const t = getSupplementCopy(locale);
  return <form className={styles.stack} onSubmit={handleForm(data => run("create", {
    faculty:data.get("faculty"), position:data.get("position"),
  }))}>
    <h3>{t("newCase")} · {academicYear}</h3>
    <CaseFields locale={locale} />
    <Button primary disabled={busy}>{t("save")}</Button>
  </form>;
}

function Dossier({ app, profile, people, locale, busy, run, upload, open, transact }: {
  app: Application; profile: Profile; people: Profile[]; locale: SupplementLocale; busy: boolean; run: Run; upload: Upload;
  open: (path: string, preview?: boolean) => Promise<void>;
  transact: (op: string, build: () => Promise<Record<string, unknown>>) => Promise<void>;
}) {
  const c = getSupplementCopy(locale);
  const t = facultyCopy[locale];
  const owner = app.owner_id === profile.id;
  const editable = owner && (app.status === "draft" || app.status === "revision");
  const reviewing = !owner && app.status === "submitted" && (profile.role === "admin" || (profile.role === "expert" && app.experts.includes(profile.id)));
  const deciding = !owner && app.status === "reviewed" && app.can_finalize;
  if (app.approved_summary) return <article className={styles.item}>
    <h3>{app.name} · {app.academic_year}</h3>
    <p className={styles.help}>{app.faculty} · {app.department} · {app.position}</p>
    <div className={styles.stack}>
      <p><span className={styles.status}>{c("approved")}</span></p>
      {app.total !== null && <div className={styles.metric}><strong>{app.total} / {maxFacultyScore}</strong><span>{t.total}</span></div>}
      {app.decision_ref && <p>{t.decisionRef} · {app.decision_ref}</p>}
    </div>
  </article>;
  if (app.can_claim) return <article className={styles.workspaceEmpty}>
    <Inbox size={27} aria-hidden /><h3>{app.name}</h3>
    <p>{app.faculty} · {app.department} · {app.academic_year}</p>
    <p>{c("claimHelp")}</p>
    <Button primary disabled={busy} onClick={() => void run("claim",{id:app.id})}>{c("claimReview")}</Button>
  </article>;
  const evidence = new Map(app.evidence.map(item => [item.criterion,item]));
  function renderEvidence(item: Criterion) {
    const saved = evidence.get(item.id);
    return <>
      {reviewing && !saved && <p className={styles.help}>{t.empty}</p>}
      {app.scores && <p><strong>{app.scores[item.id]} / {item.max}</strong></p>}
      {saved?.note && <div className={reviewing ? styles.evidenceNote : undefined}>
        {reviewing && <strong>{t.submittedNote}</strong>}
        <p className={styles.criterionDetail}>{saved.note}</p>
      </div>}
      {!!saved?.documents.length && <div className={styles.row}>{saved.documents.map((path,index) =>
        <span className={styles.row} key={path}>
          <Button disabled={busy} onClick={() => void open(path, reviewing)}>
            {reviewing && <ExternalLink size={15} className={styles.evidenceIcon} aria-hidden="true" />}
            {reviewing ? t.viewFile : t.openFile} {index+1}
          </Button>
          {editable && <Button disabled={busy} onClick={() => void run("remove_file",{id:app.id,criterion:item.id,file:path})}>{t.removeFile} {index+1}</Button>}
        </span>)}</div>}
      {editable && <details><summary>{saved ? t.saved : t.file}</summary>
        <form key={saved?.documents.join(",")} className={styles.stack} onSubmit={handleForm(data => transact("evidence", async () => {
          const files = data.getAll("files").filter((entry): entry is File => entry instanceof File && entry.size > 0);
          if (files.length + (saved?.documents.length ?? 0) > 5) throw new Error("fileError");
          return { id:app.id,criterion:item.id,note:data.get("note"),files:files.length ? await upload(app,files) : [] };
        }))}>
          <Field label={t.evidence}><textarea name="note" maxLength={3000} defaultValue={saved?.note} /></Field>
          {(saved?.documents.length ?? 0) < 5 && <Field label={t.file}><input type="file" name="files" accept={documentAccept} multiple /></Field>}
          <p className={styles.help}>{t.formats}</p><Button disabled={busy}>{c("save")}</Button>
        </form>
      </details>}
    </>;
  }
  return <article className={styles.item}>
    <h3>{app.name} · {app.academic_year}</h3>
    <p className={styles.help}>{app.faculty} · {app.department} · {app.position}</p>
    <p><span className={styles.status}>{c(app.status)}</span></p>
    <div className={styles.stack}>
      {app.review_note && <p className={styles.notice}>{app.review_ref && <strong>{app.review_ref} · </strong>}{app.review_note}</p>}
      {app.decision_ref && <div className={styles.notice}>
        <strong>{app.decision_ref}</strong>
        {app.decision_note && <p>{app.decision_note}</p>}
        {app.decision_by && <p>{t.decisionBy} {app.decision_by}</p>}
      </div>}
      {app.scores && <>
        {app.reviewer_name && <p>{c("reviewer")}: {app.reviewer_name}</p>}
        <div className={styles.metric}><strong>{app.total} / {maxFacultyScore}</strong><span>{t.total}</span></div>
        <SectionCards locale={locale} scores={app.scores} />
        {!!app.defense_bonus && <p>{t.defense}</p>}{!!app.award_bonus && <p>{t.award}</p>}
      </>}
      {editable && <>
        <details className={styles.item}><summary>{t.faculty} · {t.position}</summary>
          <form className={styles.stack} onSubmit={handleForm(data => run("case_details", {
            id:app.id,faculty:data.get("faculty"),position:data.get("position"),
          }))}>
            <CaseFields locale={locale} app={app} /><Button disabled={busy}>{c("save")}</Button>
          </form>
        </details>
        <p className={styles.help}>{t.drafts}</p>
      </>}
      {!owner && profile.role === "admin" && ["submitted","revision","reviewed"].includes(app.status) && <details className={styles.workspaceSettings}><summary>{c("assign")}</summary><form className={styles.stack}
        onSubmit={handleForm(data => run("assign",{id:app.id,experts:data.getAll("expert")}))}>
        {people.filter(p => p.role === "expert" && p.active && p.id !== app.owner_id).map(p => <label key={p.id} className={styles.check}>
          <input type="checkbox" name="expert" value={p.id} defaultChecked={app.experts.includes(p.id)} />{p.name}
        </label>)}
        <div className={styles.row}>
          <Button disabled={busy}>{c("save")}</Button>
          {!!app.experts.length && app.status !== "revision" && <Button disabled={busy}
            onClick={() => void run("release_review",{id:app.id})}>{c("releaseReview")}</Button>}
        </div>
      </form></details>}
      {!owner && profile.role === "admin" && ["approved","denied"].includes(app.status) && !app.booked_at &&
        <details className={styles.workspaceSettings}>
          <summary>{c("reopenReview")}</summary>
          <p className={styles.help}>{c("reopenReviewHelp")}</p>
          <form className={styles.stack} onSubmit={handleForm(data => run("reopen_review",{id:app.id,note:formString(data,"note")}))}>
            <Field label={c("reopenReason")}><textarea name="note" minLength={3} maxLength={2000} required /></Field>
            <Button disabled={busy}>{c("reopenReview")}</Button>
          </form>
        </details>}
      {deciding && <form id="faculty-final-decision" className={styles.reviewActions} onSubmit={handleForm(data =>
        run(data.get("action") === "deny" ? "deny" : "approve",{id:app.id,ref:data.get("ref"),note:data.get("note")}))}>
        <h3>{t.finalDecision}</h3>
        <Field label={t.decisionRef}><input name="ref" minLength={2} maxLength={180} required /></Field>
        <Field label={c("comments")}><textarea name="note" minLength={3} maxLength={2000} required /></Field>
        <div className={styles.row}>
          <Button primary name="action" value="approve" disabled={busy}>{t.approve}</Button>
          <Button name="action" value="deny" disabled={busy}>{t.deny}</Button>
        </div>
      </form>}
      {reviewing
        ? <Review app={app} locale={locale} run={run} busy={busy} renderEvidence={renderEvidence} />
        : <CriterionChecklist locale={locale} renderItem={renderEvidence} />}
      {deciding && <a className={styles.textLink} href="#faculty-final-decision">{t.finalDecision}</a>}
      {editable && <>
        {!app.evidence.length && <p className={styles.help}>{t.noEvidence}</p>}
        <Button primary disabled={busy || !app.evidence.length} onClick={() => void run("submit",{id:app.id})}>{c("submit")}</Button>
      </>}
      <details className={styles.item}><summary>{c("history")}</summary>
        <ol className={styles.stack}>{app.history.map((entry,index) => <li key={index}>
          {formatDate(entry.created_at,locale)} · {actions[entry.action] ? c(actions[entry.action]) : entry.action}
          {entry.previous_decision_ref && <> · {entry.previous_decision_ref}</>}
        </li>)}</ol>
      </details>
    </div>
  </article>;
}

function Review({ app, locale, run, busy, renderEvidence }: {
  app: Application; locale: SupplementLocale; run: Run; busy: boolean;
  renderEvidence: (item: Criterion) => ReactNode;
}) {
  const t = facultyCopy[locale];
  const c = getSupplementCopy(locale);
  const [edits,setEdits] = useState<{ version: number; draft: ReviewDraft } | null>(null);
  const incoming = app.review_draft ?? emptyReview;
  const draft = edits?.draft ?? incoming;
  const liveVersion = app.review_version ?? 0;
  const version = edits?.version ?? liveVersion;
  const stale = version !== liveVersion;
  function changeDraft(changes: Partial<ReviewDraft>) {
    setEdits(previous => ({version:previous?.version ?? liveVersion, draft:{...(previous?.draft ?? incoming), ...changes}}));
  }
  const {scores,breakdown:parts,survey:useSurvey} = draft;
  const defense = draft.defense_bonus === 3;
  const award = draft.award_bonus === 4;
  const sum = (keys: readonly {id: string}[]) =>
    Math.round(keys.reduce((total,part) => total+(parts[part.id] ?? 0),0)*100)/100;
  const totals: Scores = {...scores, "1.2":useSurvey ? sum(facultyBreakdown.teaching_survey) : parts.register ?? 0,
    "3":sum(facultyBreakdown.outreach),"7":sum(facultyBreakdown.publications)};
  const total = totalFacultyScore(totals,defense,award);
  const changePart = (id: string, value: string) => changeDraft({breakdown:{...parts,[id]:Number(value)}});
  const evidence = new Set(app.evidence.map(entry => entry.criterion));
  function renderScore(item: Criterion) {
    const supported = evidence.has(item.id);
    const breakdown = item.id === "1.2" ? facultyBreakdown.teaching_survey
      : item.id === "3" ? facultyBreakdown.outreach : item.id === "7" ? facultyBreakdown.publications : null;
    if (breakdown) return <fieldset className={styles.reviewBreakdown} disabled={!supported || busy}>
      <legend>{t.score}</legend>
      {item.id === "1.2" && <Field label={t.scoreSource}><select value={useSurvey ? "yes" : "no"}
        onChange={e => changeDraft({survey:e.target.value === "yes"})}>
        <option value="yes">{t.surveyYes}</option><option value="no">{t.surveyNo}</option>
      </select></Field>}
      {item.id === "1.2" && !useSurvey ? <Field label={t.score}>
        <select value={parts.register ?? 0} onChange={e => changePart("register",e.target.value)}>
          {[0,2,5,7].map(n => <option key={n}>{n}</option>)}
        </select>
      </Field> : breakdown.map(part => <Field key={part.id} label={part.label[locale]}>
        {item.id === "3" ? <select value={parts[part.id] ?? 0} onChange={e => changePart(part.id,e.target.value)}>
          <option>0</option><option>{part.max}</option>
        </select> : <input type="number" min={0} max={part.max} step="0.01" value={parts[part.id] ?? 0}
          onChange={e => changePart(part.id,e.target.value)} />}
      </Field>)}
    </fieldset>;
    const choices = allowedScoreChoices[item.id];
    const update = (value: string) => changeDraft({scores:{...scores,[item.id]:Number(value)}});
    return <>
      <Field label={`${t.score} · 0–${item.max}`}>
        {choices ? <select value={scores[item.id] ?? 0} disabled={!supported || busy} onChange={e => update(e.target.value)}>
          {choices.map(score => <option key={score}>{score}</option>)}
        </select> : <input type="number" min={0} max={item.max} step="0.01" disabled={!supported || busy}
          value={scores[item.id] ?? 0} onChange={e => update(e.target.value)} />}
      </Field>
      {item.id === "10" && <label className={styles.check}>
        <input type="checkbox" checked={defense} disabled={!supported || busy} onChange={e => changeDraft({defense_bonus:e.target.checked ? 3 : 0})} />{t.defense}
      </label>}
      {item.id === "15" && <label className={styles.check}>
        <input type="checkbox" checked={award} disabled={!supported || busy} onChange={e => changeDraft({award_bonus:e.target.checked ? 4 : 0})} />{t.award}
      </label>}
    </>;
  }
  return <form className={styles.reviewForm} onInvalidCapture={event => {
    if (event.target instanceof HTMLElement) {
      for (let details = event.target.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
        details.open = true;
      }
    }
  }} onSubmit={handleForm(data => {
    if (stale) return;
    const info = { id:app.id,ref:draft.ref,note:draft.note,version };
    const action = data.get("action");
    return action === "revision" ? run("revision",info) : run(action === "save_review" ? "save_review" : "review",{
      ...info,scores:Object.fromEntries(facultyRubric.map(item => [item.id,totals[item.id] ?? 0])),
      breakdown:parts, survey:useSurvey, defense_bonus:defense ? 3 : 0, award_bonus:award ? 4 : 0,
    });
  })}>
    {app.review_draft?.updated_at && <p className={styles.notice}>
      {c("reviewDraftSaved")} · {app.review_draft.editor} · {formatDate(app.review_draft.updated_at,locale)}
    </p>}
    {stale && <div className={styles.notice}>{c("stale_review")}
      <div><Button disabled={busy} onClick={() => setEdits(null)}>{c("loadReviewDraft")}</Button></div>
    </div>}
    <div className={styles.reviewTotal} role="status">
      <span>{t.total}</span><strong>{total} <span>/ {maxFacultyScore}</span></strong>
    </div>
    <CriterionChecklist locale={locale} renderItem={renderEvidence} review={{
      scores:totals, renderScore, firstCriterion:facultyRubric.find(item => evidence.has(item.id))?.id,
    }} />
    <div className={styles.reviewActions}>
      <Field label={t.ref}><input name="ref" maxLength={180} value={draft.ref} onChange={e => changeDraft({ref:e.target.value})} /></Field>
      <Field label={c("comments")}><textarea name="note" maxLength={2000} value={draft.note} onChange={e => changeDraft({note:e.target.value})} /></Field>
      <div className={styles.row}>
        <Button primary name="action" value="review" disabled={busy || stale}>{t.conclusion}</Button>
        <Button name="action" value="save_review" disabled={busy || stale}>{c("saveReviewDraft")}</Button>
        <Button name="action" value="revision" disabled={busy || stale}>{c("returnCase")}</Button>
      </div>
    </div>
  </form>;
}

function Accounting({ payments, locale, busy, run }: { payments: Payment[]; locale: SupplementLocale; busy: boolean; run: Run }) {
  const c = getSupplementCopy(locale);
  const t = facultyCopy[locale];
  function download() {
    const rows = [[c("fullName"),c("department"),c("year"),t.total,t.decisionRef,t.receipt],
      ...payments.map(row => [row.name,row.department,row.academic_year,row.total,row.decision_ref,row.booked_ref])];
    const csv = rows.map(row => row.map(value => {
      const text = String(value ?? "");
      return '"' + (/^\s*[=+\-@]|^[\t\r\n]/.test(text) ? "'" : "") + text.replaceAll('"','""') + '"';
    }).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "faculty-evaluation.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url),1000);
  }
  return <section className={styles.stack}>
    <h3>{t.report}</h3><p className={styles.help}>{t.reportInfo}</p>
    <Button disabled={!payments.length} onClick={download}>{c("export")}</Button>
    {!payments.length && <p className={styles.help}>{c("noCases")}</p>}
    {payments.map(row => <div className={styles.item} key={row.id}>
      <strong>{row.name} · {row.department} · {row.total} / {maxFacultyScore}</strong>
      <p>{row.academic_year} · {row.decision_ref}</p>
      {row.booked_ref ? <p>{t.received} · {row.booked_ref}</p> : <form className={styles.row}
        onSubmit={handleForm(data => run("book",{id:row.id,ref:data.get("ref")}))}>
        <Field label={t.receipt}><input name="ref" minLength={2} maxLength={180} required /></Field>
        <Button disabled={busy}>{t.record}</Button>
      </form>}
    </div>)}
  </section>;
}
