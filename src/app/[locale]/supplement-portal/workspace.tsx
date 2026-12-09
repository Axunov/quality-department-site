"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { criterionLimit, degreeCap, estimate, supplementCriteria, type Degree, type EvidenceInput } from "@/lib/supplements/calculation";
import { areaRole, portalAreas, portalPath, type PortalArea } from "@/lib/supplements/portal";
import { documentText, getSupplementCopy, portalText, type CopyKey, type SupplementLocale } from "@/lib/supplements/copy";
import { criterionReference, detectEvidenceFile, documentAccept, documentKinds } from "@/lib/supplements/documents";
import { CriterionChecklist } from "./document-checklist";
import styles from "./supplements.module.css";

type Copy = ReturnType<typeof getSupplementCopy>;
type Role = "teacher" | "admin" | "expert" | "council" | "accountant";
type Status = "draft" | "submitted" | "revision" | "reviewed" | "approved" | "denied";
type Profile = { id: string; name: string; department: string; role: Role; active: boolean; email?: string };
type Evidence = EvidenceInput & { id: string; result_date: string; registry_id: string | null; description: string; documents: string[]; checked: boolean; percent: number | null };
type Schedule = { month: string; monthly: number; one_time: number; booked_at: string | null };
type Application = {
  id: string; owner_id: string; name: string; department: string; reporting_year: number; degree: Degree; degree_date: string;
  title: "none" | "docent" | "professor"; status: Status; diploma: string | null; recommendation: string | null; recognition?: string | null; title_proof?: string | null;
  evidence: Evidence[]; experts: string[]; history: { action: string; created_at: string }[]; schedule: Schedule[];
  commission_ref: string | null; review_note: string | null; recommended_monthly: number | null; recommended_once: number | null;
  council_ref: string | null; order_ref: string | null; decision_note: string | null; approved_monthly: number | null; approved_once: number | null;
};
type Payment = Schedule & { application_id: string; name: string; department: string; council_ref: string; order_ref: string; booked_ref: string | null };
type State = { profile: Profile | null; needs_mfa: boolean; people: Profile[]; applications: Application[]; payments: Payment[] };
type Run = (command: string, data?: Record<string, unknown>) => Promise<void>;
type Submit = (data: FormData) => void | Promise<void>;
type Upload = (app: Application, files: File[]) => Promise<string[]>;
const bucket = "supplement-documents";
const failures: CopyKey[] = ["access_denied", "invalid_input", "ineligible", "invalid_evidence", "invalid_file", "missing_documents", "missing_registry", "missing_reference", "invalid_score", "invalid_period", "monthly_cap", "duplicate_result", "duplicate_year", "evidence_limit", "fileError", "authError"];
const actions: Record<string, CopyKey> = { create:"create", add_evidence:"add_evidence", update_evidence:"update_evidence", remove_evidence:"remove_evidence", attach:"attach", submit:"submitted", assign:"assign", review:"reviewed", revision:"revision", approve:"approved", deny:"denied", book:"booked", profile_case:"profile_case" };
const dateLocale = { ru:"ru-RU", uz:"uz-Latn-UZ", en:"en-GB" };
const formatDate = (value: string, locale: SupplementLocale) =>
  new Intl.DateTimeFormat(dateLocale[locale], {dateStyle:"medium", timeZone:"Asia/Tashkent"}).format(new Date(value));
const formatMonth = (value: string, locale: SupplementLocale) =>
  new Intl.DateTimeFormat(dateLocale[locale], {month:"long", year:"numeric", timeZone:"UTC"}).format(new Date(value));
const formatPercent = (value: number, locale: SupplementLocale) =>
  new Intl.NumberFormat(dateLocale[locale], {style:"percent", maximumFractionDigits:2}).format(value / 100);
const formString = (data: FormData, key: string) => String(data.get(key) ?? "");
const monthDate = (data: FormData, key: string) => formString(data, key) ? formString(data, key) + "-01" : null;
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
function DegreeField({ t, value, onChange }: { t: Copy; value?: Degree; onChange?: (degree: Degree) => void }) {
  return <Field label={t("degree")}><select name="degree" defaultValue={onChange ? undefined : value ?? ""} value={onChange ? value : undefined}
    onChange={onChange ? event => onChange(event.target.value as Degree) : undefined} required>
    {!onChange && <option value="">{t("select")}</option>}
    <option value="phd">PhD</option><option value="dsc">DSc</option>
  </select></Field>;
}
function CriterionField({ locale, value, onChange }: { locale: SupplementLocale; value: string; onChange: (id: string) => void }) {
  const t = getSupplementCopy(locale);
  return <Field label={t("criterion")}><select name="criterion" value={value} onChange={event => onChange(event.target.value)} required>
    <option value="">{t("select")}</option>
    {(["monthly", "one_time"] as const).map(kind => <optgroup key={kind} label={t(kind)}>
      {supplementCriteria.filter(item => item.kind === kind).map(item =>
        <option key={item.id} value={item.id}>{item.group.replace("-", " ")} · {item.label[locale]}</option>)}
    </optgroup>)}
  </select></Field>;
}
function AuthorsField({ t, criterion }: { t: Copy; criterion: string }) {
  if (!supplementCriteria.find(item => item.id === criterion)?.shared) return null;
  return <div><Field label={t("authors")}><input type="number" min={1} max={10000} name="authors" defaultValue={1} required /></Field>
    {criterion.startsWith("9-k") && <p className={styles.help}>{t("authorHelp")}</p>}</div>;
}
function Metrics({ locale, monthly, once, combined }: { locale: SupplementLocale; monthly: number; once: number; combined?: number }) {
  const t = getSupplementCopy(locale);
  const values: [CopyKey, number][] = [["monthly", monthly], ["one_time", once]];
  if (combined !== undefined) values.push(["combined", combined]);
  return <div className={styles.metrics} aria-live="polite">{values.map(([label, rate]) =>
    <div key={label} className={styles.metric}><strong>{formatPercent(rate, locale)}</strong><span>{t(label)}</span></div>)}</div>;
}
export function Calculator({ locale }: { locale: SupplementLocale }) {
  const t = getSupplementCopy(locale);
  const [degree, setDegree] = useState<Degree>("phd");
  const [criterion, setCriterion] = useState("");
  const [results, setResults] = useState<(EvidenceInput & { id: string })[]>([]);
  const rates = estimate(degree, results);
  return <section className={styles.panel} id="supplement-calculator">
    <h2>{t("example")}</h2><p className={styles.help}>{t("estimateHelp")}</p>
    <div className={styles.stack}>
      <Metrics locale={locale} monthly={rates.monthly} once={rates.oneTime} combined={rates.combined} />
      <form className={styles.stack} onSubmit={handleForm(data => {
        setResults(previous => [...previous, { id: crypto.randomUUID(), criterion, authors: Number(data.get("authors") ?? 1) }]);
        setCriterion("");
      })}>
        <div className={styles.grid}><DegreeField t={t} value={degree} onChange={setDegree} />
          <CriterionField locale={locale} value={criterion} onChange={setCriterion} />
          <AuthorsField key={criterion} t={t} criterion={criterion} />
        </div>
        <Button disabled={!criterion}>{t("add")}</Button>
      </form>
      {results.length > 0 && <ul className={styles.list}>{results.map(item => <li key={item.id} className={`${styles.item} ${styles.row}`}>
        <span>{supplementCriteria.find(rule => rule.id === item.criterion)?.label[locale]} · {formatPercent(criterionLimit(item.criterion, item.authors), locale)}</span>
        <Button onClick={() => setResults(previous => previous.filter(result => result.id !== item.id))}>{t("remove")}</Button>
      </li>)}</ul>}
    </div>
  </section>;
}

export function Workspace({ locale, url, publishableKey, area }: { locale: SupplementLocale; url: string; publishableKey: string; area: PortalArea }) {
  const t = getSupplementCopy(locale);
  const copy = portalText[locale];
  const client = useMemo(() => createClient(url, publishableKey, {
    auth: { storageKey: "okko-supplements-auth", flowType: "implicit" },
  }), [url, publishableKey]);
  const [identity, setIdentity] = useState<string | null | undefined>(undefined);
  const [state, setState] = useState<State | null>(null);
  const [recovery, setRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<CopyKey | null>(null);
  const [error, setError] = useState<CopyKey | null>(null);
  const [selected, setSelected] = useState("");
  const activeIdentity = useRef<string | null>(null);
  const actionLock = useRef(false);

  const rpc = useCallback(async (op: string, p: Record<string, unknown> = {}) => {
    const { data, error } = await client.rpc("scientific_supplements", { op, p });
    if (error) throw new Error(error.message);
    return data;
  }, [client]);

  const role = areaRole[area];
  const refresh = useCallback(async (user: string) => {
    const next: State = await rpc("state", { scope: role });
    if (activeIdentity.current === user) setState(next);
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
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function mutate(op: string, data?: Record<string, unknown>) {
    const result = await rpc(op, data);
    if (op === "create" && result?.id) setSelected(result.id);
    if (identity) await refresh(identity);
  }
  const run: Run = (op, data) => work(() => mutate(op, data), "ok");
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
  const open = (file: string) => work(async () => {
    const { data, error } = await client.storage.from(bucket).createSignedUrl(file, 30, { download:"evidence." + (file.split(".").at(-1) ?? "pdf") });
    if (error) throw new Error("invalid_file");
    const link = document.createElement("a");
    link.href = data.signedUrl;
    link.rel = "noreferrer";
    link.click();
  });
  const authResult = async (response: Promise<{ error: unknown }>) => {
    if ((await response).error) throw new Error("authError");
  };
  const status = error ? <p className={styles.error} role="alert">{t(error)}</p>
    : notice ? <p className={styles.notice} role="status">{t(notice)}</p> : null;
  const ownArea = state?.profile && portalAreas.find(candidate => candidate !== "registration" && areaRole[candidate] === state.profile?.role);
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
  else if (!state.profile && area !== "registration" && area !== "teacher") content = <div className={styles.stack}>
    <p className={styles.notice}>{copy.roleMismatch}</p>
    <a className={styles.textLink} href={portalPath(locale, "registration")}>{copy.registration}</a>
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
  else if (area === "registration") content = <a className={styles.textLink} href={portalPath(locale, "teacher")}>{copy.teacher}</a>;
  else if (state.needs_mfa) content = <StaffVerification client={client} t={t} busy={busy}
    work={work} finish={() => refresh(identity)} />;
  else {
    const profile = state.profile;
    const applications = state.applications;
    const app = applications.find(item => item.id === selected);
    content = <>
      {role === "admin" && <People locale={locale} users={state.people} run={run} busy={busy} />}
      {role === "accountant" && <Accounting locale={locale} payments={state.payments} run={run} busy={busy} />}
      {role !== "accountant" && <div className={`${styles.split} ${styles.stack}`}>
        <div className={styles.list}>
          <h3>{t(role === "teacher" ? "mine" : "cases")}</h3>
          {role === "teacher" && <button type="button" className={`${styles.button} ${styles.caseButton}`}
            aria-pressed={selected === "new"} onClick={() => setSelected("new")}>{t("newCase")}</button>}
          {!applications.length && <p className={styles.help}>{t("noCases")}</p>}
          {applications.map(item => <button type="button" key={item.id} className={`${styles.button} ${styles.caseButton}`}
            aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
            {item.reporting_year} · {item.degree.toUpperCase()} · {t(item.status)}{item.owner_id !== profile.id && <><br />{item.name}</>}
          </button>)}
        </div>
        <div>
          {selected === "new" && role === "teacher" ? <NewApplication locale={locale} run={run} busy={busy} />
            : app ? <Dossier key={app.id + app.status + (app.review_note ?? "")} app={app} profile={profile} people={state.people}
              locale={locale} busy={busy} run={run} upload={upload} open={open}
              transact={(op, build) => work(async () => mutate(op, await build()), "ok")} />
              : <p className={styles.help}>{t("chooseCase")}</p>}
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
  const [reset, setReset] = useState(false);
  const mode = reset ? "reset" : area === "registration" ? "signUp" : "signIn";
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
    }, recovery ? "ok" : mode === "signIn" ? undefined : "checkEmail"))}>
      <div className={styles.grid}>
        {!recovery && <Field label={t("email")}><input name="email" type="email" autoComplete="email" maxLength={254} required /></Field>}
        {(recovery || mode !== "reset") && <Field label={t("password")}>
          <input name="password" type="password" autoComplete={recovery || mode === "signUp" ? "new-password" : "current-password"}
            minLength={recovery || mode === "signUp" ? 10 : undefined} maxLength={128} required />
        </Field>}
      </div>
      <Button primary disabled={busy}>{t(recovery ? "newPassword" : mode)}</Button>
    </form>
    {!recovery && area !== "registration" && <Button disabled={busy} onClick={() => setReset(!reset)}>{t(reset ? "signIn" : "reset")}</Button>}
  </div>;
}

function StaffVerification({ client, t, busy, work, finish }: {
  client: SupabaseClient; t: Copy; busy: boolean; work:(job: () => Promise<void>) => Promise<void>; finish: () => Promise<void>;
}) {
  const [factor, setFactor] = useState<{ id: string; secret?: string } | null>(null);
  async function prepare() {
    const list = await client.auth.mfa.listFactors();
    if (list.error) throw new Error("authError");
    const existing = list.data.totp[0];
    if (existing) {
      setFactor({ id:existing.id });
      return;
    }
    for (const pending of list.data.all.filter(item => item.factor_type === "totp" && item.status === "unverified")) {
      await client.auth.mfa.unenroll({ factorId:pending.id });
    }
    const { data, error } = await client.auth.mfa.enroll({ factorType:"totp", issuer:"OKKO" });
    if (error) throw new Error("authError");
    setFactor({ id:data.id, secret:data.totp.secret });
  }
  return <div className={styles.stack}>
    <p className={styles.help}>{t("mfaHelp")}</p>
    {!factor
      ? <Button disabled={busy} onClick={() => void work(prepare)}>{t("mfaSetup")}</Button>
      : <form className={styles.stack} onSubmit={handleForm(data => work(async () => {
          const { error } = await client.auth.mfa.challengeAndVerify({ factorId:factor.id, code:formString(data,"code") });
          if (error) throw new Error("authError");
          await finish();
        }))}>
        {factor.secret && <p className={styles.item}>{t("mfaSecret")} <strong><code>{factor.secret}</code></strong></p>}
        <Field label={t("mfaCode")}><input name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" required /></Field>
        <Button primary disabled={busy}>{t("mfaVerify")}</Button>
      </form>}
  </div>;
}

function DegreeDetails({ t, app }: { t: Copy; app?: Application }) {
  return <div className={styles.grid}>
    <DegreeField t={t} value={app?.degree} />
    <Field label={t("degreeDate")}><input name="date" type="date" defaultValue={app?.degree_date} required /></Field>
    <Field label={t("title")}><select name="title" defaultValue={app?.title ?? "none"}>
      {(["none", "docent", "professor"] as const).map(title => <option key={title} value={title}>{t(title)}</option>)}
    </select></Field>
  </div>;
}

function NewApplication({ locale, run, busy }: { locale: SupplementLocale; run: Run; busy: boolean }) {
  const t = getSupplementCopy(locale);
  const year = Number(new Intl.DateTimeFormat("en", {timeZone:"Asia/Tashkent", year:"numeric"}).format(new Date()));
  return <form className={styles.stack} onSubmit={handleForm(data => run("create", {
    degree: data.get("degree"), date: data.get("date"), title: data.get("title"), year: data.get("year"),
    main_job: data.has("main"), doctorate: !data.has("notDoctorate"),
  }))}>
    <h3>{t("newCase")}</h3>
    <Field label={t("year")}><input name="year" type="number" min={2020} max={year} defaultValue={year} required /></Field>
    <DegreeDetails t={t} />
    <label className={styles.check}><input name="main" type="checkbox" required />{t("mainJob")}</label>
    <label className={styles.check}><input name="notDoctorate" type="checkbox" required />{t("doctorate")}</label>
    <Button primary disabled={busy}>{t("save")}</Button>
  </form>;
}

function Dossier({ app, profile, people, locale, busy, run, upload, open, transact }: {
  app: Application; profile: Profile; people: Profile[]; locale: SupplementLocale; busy: boolean; run: Run; upload: Upload;
  open: (path: string) => Promise<void>;
  transact: (op: string, build: () => Promise<Record<string, unknown>>) => Promise<void>;
}) {
  const t = getSupplementCopy(locale);
  const docs = documentText[locale];
  const owner = profile.id === app.owner_id;
  const editable = owner && (app.status === "draft" || app.status === "revision");
  const reviewing = !owner && profile.role === "expert" && app.experts.includes(profile.id) && app.status === "submitted";
  const deciding = !owner && profile.role === "council" && app.status === "reviewed";
  const estimated = estimate(app.degree, app.evidence);
  const missingRegistry = app.evidence.filter(item => !item.registry_id).length;
  const complete = Boolean(app.diploma && app.recommendation && app.evidence.length && !missingRegistry);
  const roles = people.filter(person => person.role === "expert" && person.active && person.id !== app.owner_id);

  return <article className={styles.item}>
    <h3>{app.reporting_year} · {app.name}</h3>
    <p className={styles.help}>{app.department} · {app.degree.toUpperCase()} · {formatDate(app.degree_date, locale)} · {t(app.title)}</p>
    <p><span className={styles.status}>{t(app.status)}</span></p>
    <div className={styles.stack}>
      <div><h3>{t("example")}</h3><Metrics locale={locale} monthly={estimated.monthly} once={estimated.oneTime} combined={estimated.combined} /></div>
      {app.review_note && <div className={styles.notice}>{app.review_note}{app.commission_ref && <p>{t("commissionRef")} · {app.commission_ref}</p>}</div>}
      {app.recommended_monthly !== null && app.recommended_once !== null && <div>
        <h3>{t("recommendationRate")}</h3><Metrics locale={locale} monthly={app.recommended_monthly} once={app.recommended_once} />
      </div>}
      {app.approved_monthly !== null && app.approved_once !== null && <div>
        <h3>{t("decisionRate")}</h3><Metrics locale={locale} monthly={app.approved_monthly} once={app.approved_once} />
        <p>{app.council_ref}{app.order_ref && <> · {t("order")} · {app.order_ref}</>}</p><p>{app.decision_note}</p>
        {!!app.schedule.length && <ScheduleTable locale={locale} rows={app.schedule} />}
      </div>}
      {editable && <details className={styles.item}><summary>{t("degree")}</summary>
        <form className={styles.stack} onSubmit={handleForm(data => run("profile_case", {
          id: app.id, degree: data.get("degree"), date: data.get("date"), title: data.get("title"),
        }))}>
          <DegreeDetails t={t} app={app} /><Button disabled={busy}>{t("save")}</Button>
        </form>
      </details>}
      <section className={styles.stack}>
        <h3>{docs.base}</h3>
        <div className={styles.grid}>{documentKinds.filter(kind => kind !== "title_proof" || app.title !== "none").map(kind => {
          const path = app[kind];
          const required = kind === "diploma" || kind === "recommendation";
          return <div className={styles.item} key={kind}>
            <h3>{docs[kind]}</h3>
            <p className={styles.help}>{docs[`${kind}Help`]}</p>
            <p><span className={styles.status}>{path ? docs.attached : required ? docs.missing : docs.optional}</span></p>
            {path && <Button disabled={busy} onClick={() => void open(path)}>{docs.openFile}</Button>}
            {editable && <form key={path ?? kind} className={styles.stack} onSubmit={handleForm(data => transact("attach", async () => {
              const [file] = await upload(app, data.getAll("file").filter((entry): entry is File => entry instanceof File && entry.size > 0));
              return { id: app.id, kind, file };
            }))}>
              <Field label={docs.uploadFile}><input name="file" type="file" accept={documentAccept} required /></Field>
              <p className={styles.help}>{docs.baseFileHelp}</p>
              <Button disabled={busy}>{t("save")}</Button>
            </form>}
          </div>;
        })}</div>
      </section>
      <section className={styles.stack}>
        <h3>{t("evidence")}</h3>
        {app.evidence.map(item => <EvidenceCard key={item.id} item={item} locale={locale} busy={busy} open={open}
          remove={editable ? () => void run("remove_evidence", { id:app.id, line:item.id }) : undefined}
          edit={editable ? data => transact("update_evidence", async () => {
            const chosen = data.getAll("files").filter((entry): entry is File => entry instanceof File && entry.size > 0);
            if (item.documents.length + chosen.length > 5) throw new Error("fileError");
            return { id:app.id, line:item.id, registry_id:data.get("registry_id"), files:chosen.length ? await upload(app, chosen) : [] };
          }) : undefined} />)}
        {editable && <CriterionChecklist locale={locale} results={app.evidence} renderForm={criterion =>
          <form key={criterion + app.evidence.length} className={styles.stack} onSubmit={handleForm(data =>
            transact("add_evidence", async () => ({
              id: app.id, criterion, date: data.get("date"), registry_id: data.get("registry_id"),
              note: data.get("note"), authors: Number(data.get("authors") ?? 1),
              files: await upload(app, data.getAll("files").filter((entry): entry is File => entry instanceof File && entry.size > 0)),
            })))}>
            <div className={styles.grid}>
              <Field label={t("resultDate")}><input name="date" type="date" min={app.degree_date > `${app.reporting_year}-01-01` ? app.degree_date : `${app.reporting_year}-01-01`}
                max={`${app.reporting_year}-12-31`} required /></Field>
              <AuthorsField key={criterion} t={t} criterion={criterion} />
            </div>
            <Field label={t("registry")}><input name="registry_id" minLength={2} maxLength={300} /></Field>
            <p className={styles.help}>{docs.registryHelp}</p>
            <Field label={t("descriptionField")}><textarea name="note" minLength={3} maxLength={2000} required /></Field>
            <Field label={docs.uploadFile}><input name="files" type="file" accept={documentAccept} multiple required /></Field>
            <p className={styles.help}>{docs.fileHelp}</p>
            <Button primary disabled={busy}>{t("save")}</Button>
          </form>
        } />}
      </section>
      {editable && <section className={styles.item}>
        <h3>{docs.checkBefore}</h3>
        <p className={styles.help}>{docs.submitHelp}</p>
        <ul className={styles.stack}>
          <li>{docs.diploma} · {app.diploma ? docs.attached : docs.missing}</li>
          <li>{docs.recommendation} · {app.recommendation ? docs.attached : docs.missing}</li>
          <li>{t("evidence")} · {app.evidence.length}</li>
          {missingRegistry > 0 && <li>{t("missing_registry")} ({missingRegistry})</li>}
        </ul>
        <div className={styles.stack}>
          <Button primary disabled={busy || !complete} onClick={() => void run("submit", { id:app.id })}>{t("submit")}</Button>
        </div>
      </section>}
      {!owner && profile.role === "admin" && (app.status === "submitted" || app.status === "revision") &&
        <form className={styles.stack} onSubmit={handleForm(data => run("assign", { id:app.id, experts:data.getAll("expert") }))}>
          <h3>{t("assign")}</h3>
          {!roles.length && <p className={styles.help}>{t("noExperts")}</p>}
          {roles.map(person => <label key={person.id} className={styles.check}>
            <input name="expert" type="checkbox" value={person.id} defaultChecked={app.experts.includes(person.id)} />{person.name}
          </label>)}
          {!!roles.length && <Button disabled={busy}>{t("save")}</Button>}
        </form>}
      {reviewing && <Review app={app} locale={locale} busy={busy} run={run} />}
      {deciding && <Decision app={app} locale={locale} busy={busy} run={run} />}
      <details className={styles.item}><summary>{t("history")}</summary>
        <ol className={styles.stack}>{app.history.map((entry, index) => <li key={entry.created_at + index}>
          {formatDate(entry.created_at, locale)} · {actions[entry.action] ? t(actions[entry.action]) : entry.action}
        </li>)}</ol>
      </details>
    </div>
  </article>;
}

function EvidenceCard({ item, locale, busy, open, remove, edit }: {
  item: Evidence; locale: SupplementLocale; busy: boolean; open:(path: string) => Promise<void>; remove?: () => void; edit?: Submit;
}) {
  const t = getSupplementCopy(locale);
  const rule = supplementCriteria.find(criterion => criterion.id === item.criterion);
  const docs = documentText[locale];
  return <div className={styles.item}>
    <strong>{item.description}</strong>
    <p className={styles.help}>{rule && `${criterionReference(rule.id, rule.group)} · ${rule.label[locale]}`} · {formatDate(item.result_date, locale)} · {item.registry_id || docs.registryPending}</p>
    <p className={styles.help}>{t("perResult")} · {formatPercent(criterionLimit(item.criterion, item.authors), locale)}
      {item.percent !== null && <> · {t("percent")} · {formatPercent(item.percent, locale)}</>}</p>
    <p className={styles.row}>{item.documents.map((path, index) =>
      <Button key={path} disabled={busy} onClick={() => void open(path)}>{docs.openFile} {index + 1}</Button>)}
      {remove && <Button disabled={busy} onClick={remove}>{t("remove")}</Button>}
    </p>
    {edit && <details className={styles.stack}>
      <summary>{docs.editResult}</summary>
      <form key={item.documents.length + ":" + item.registry_id} className={styles.stack} onSubmit={handleForm(edit)}>
        <Field label={t("registry")}><input name="registry_id" minLength={2} maxLength={300} defaultValue={item.registry_id ?? ""} /></Field>
        {item.documents.length < 5 && <Field label={docs.uploadFile}><input name="files" type="file" accept={documentAccept} multiple /></Field>}
        <Button disabled={busy}>{t("save")}</Button>
      </form>
    </details>}
  </div>;
}

function Review({ app, locale, busy, run }: { app: Application; locale: SupplementLocale; busy: boolean; run: Run }) {
  const t = getSupplementCopy(locale);
  return <form className={styles.stack} onSubmit={handleForm(data => {
    const id = app.id;
    const note = data.get("note");
    if (data.get("action") === "revision") return run("revision", { id, note });
    const scores = Object.fromEntries(app.evidence.map(item => [item.id, {
      checked: data.has("verified-" + item.id), percent: Number(data.get("rate-" + item.id) ?? 0),
    }]));
    return run("review", { id, note, ref:data.get("ref"), scores });
  })}>
    <h3>{t("expert")}</h3>
    {app.evidence.map(item => {
      const rule = supplementCriteria.find(criterion => criterion.id === item.criterion);
      return <div className={`${styles.item} ${styles.stack}`} key={item.id}>
        <strong>{item.description} · {item.registry_id}</strong>
        <label className={styles.check}><input name={"verified-" + item.id} type="checkbox" />{t("confirmed")}</label>
        <Field label={t("percent")}><input name={"rate-" + item.id} type="number" min={0} max={criterionLimit(item.criterion, item.authors)}
          step={rule?.fixed ? rule.limit : "0.01"} defaultValue={0} /></Field>
      </div>;
    })}
    <Field label={t("commissionRef")}><input name="ref" maxLength={180} /></Field>
    <Field label={t("comments")}><textarea name="note" minLength={3} maxLength={2000} required /></Field>
    <div className={styles.row}>
      <Button primary name="action" value="review" disabled={busy}>{t("conclude")}</Button>
      <Button name="action" value="revision" disabled={busy}>{t("returnCase")}</Button>
    </div>
  </form>;
}

function Decision({ app, locale, busy, run }: { app: Application; locale: SupplementLocale; busy: boolean; run: Run }) {
  const t = getSupplementCopy(locale);
  const [monthly, setMonthly] = useState(app.recommended_monthly ?? 0);
  const [once, setOnce] = useState(app.recommended_once ?? 0);
  return <form className={styles.stack} onSubmit={handleForm(data => {
    const common = { id:app.id, ref:data.get("ref"), note:data.get("note") };
    if (data.get("action") === "deny") return run("deny", common);
    return run("approve", { ...common, monthly, one_time:once, start:monthDate(data,"start"),
      months:Number(data.get("months") ?? 0), once_month:monthDate(data,"once_month"), order:data.get("order") });
  })}>
    <h3>{t("council")}</h3>
    <div className={styles.grid}>
      <Field label={t("councilRef")}><input name="ref" minLength={2} maxLength={180} required /></Field>
      <Field label={t("order")}><input name="order" maxLength={180} /></Field>
      <Field label={t("monthly") + " (%)"}><input type="number" value={monthly} min={0} max={app.recommended_monthly ?? 0} step="0.01"
        onChange={event => setMonthly(event.target.valueAsNumber || 0)} /></Field>
      <Field label={t("one_time") + " (%)"}><input type="number" value={once} min={0} max={app.recommended_once ?? 0} step="0.01"
        onChange={event => setOnce(event.target.valueAsNumber || 0)} /></Field>
      {monthly > 0 && <>
        <Field label={t("begins")}><input type="month" name="start" /></Field>
        <Field label={t("months")}><input type="number" name="months" min={1} max={12} defaultValue={12} /></Field>
      </>}
      {once > 0 && <Field label={t("onceMonth")}><input type="month" name="once_month" /></Field>}
    </div>
    {monthly + once > degreeCap[app.degree] && <p className={styles.help}>{t("estimateHelp")}</p>}
    <Field label={t("comments")}><textarea name="note" minLength={3} maxLength={2000} required /></Field>
    <div className={styles.row}>
      <Button primary name="action" value="approve" disabled={busy || monthly + once === 0}>{t("approve")}</Button>
      <Button name="action" value="deny" disabled={busy}>{t("deny")}</Button>
    </div>
  </form>;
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

function ScheduleTable({ locale, rows }: { locale: SupplementLocale; rows: Schedule[] }) {
  const t = getSupplementCopy(locale);
  return <div className={styles.table}><table><thead><tr>
    <th scope="col">{t("month")}</th><th scope="col">{t("monthly")}</th><th scope="col">{t("one_time")}</th><th scope="col">{t("booked")}</th>
  </tr></thead><tbody>{rows.map(row => <tr key={row.month}>
    <td>{formatMonth(row.month,locale)}</td><td>{formatPercent(row.monthly,locale)}</td>
    <td>{formatPercent(row.one_time,locale)}</td><td>{row.booked_at ? formatDate(row.booked_at,locale) : "—"}</td>
  </tr>)}</tbody></table></div>;
}

function Accounting({ payments, locale, busy, run }: { payments: Payment[]; locale: SupplementLocale; busy: boolean; run: Run }) {
  const t = getSupplementCopy(locale);
  const [month, setMonth] = useState("");
  const months = [...new Set(payments.map(row => row.month))];
  const filtered = payments.filter(row => !month || row.month === month);
  const headers = ["fullName","department","month","monthly","one_time","councilRef","order","payrollRef"] as const;
  function exportCsv() {
    const cell = (value: string | number) => {
      const text = String(value);
      return '"' + (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"';
    };
    const rows = [headers.map(t), ...filtered.map(row => [row.name, row.department, row.month, row.monthly, row.one_time, row.council_ref, row.order_ref, row.booked_ref ?? ""])];
    const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map(row => row.map(cell).join(",")).join("\r\n")], { type:"text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `supplements-${month ? month.slice(0,7) : "register"}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className={styles.stack}>
    <h3>{t("payments")}</h3><p className={styles.help}>{t("payrollHelp")}</p>
    <div className={styles.row}><Field label={t("month")}><select value={month} onChange={event => setMonth(event.target.value)}>
      <option value="">{t("anyMonth")}</option>{months.map(date => <option key={date} value={date}>{formatMonth(date,locale)}</option>)}
    </select></Field><Button disabled={!filtered.length} onClick={exportCsv}>{t("export")}</Button></div>
    {!filtered.length && <p className={styles.help}>{t("noPayments")}</p>}
    {filtered.map(row => <div className={styles.item} key={row.application_id + row.month}>
      <strong>{row.name} · {row.department}</strong>
      <p>{formatMonth(row.month,locale)} · {t("monthly")} {formatPercent(row.monthly,locale)} · {t("one_time")} {formatPercent(row.one_time,locale)}</p>
      <p className={styles.help}>{t("councilRef")} · {row.council_ref} · {t("order")} · {row.order_ref}</p>
      {row.booked_at ? <p className={styles.status}>{t("booked")} · {row.booked_ref}</p>
        : <form className={styles.row} onSubmit={handleForm(data => run("book", { id:row.application_id, month:row.month, ref:data.get("ref") }))}>
          <Field label={t("payrollRef")}><input name="ref" minLength={2} maxLength={180} required /></Field>
          <Button disabled={busy}>{t("book")}</Button>
        </form>}
    </div>)}
  </section>;
}
