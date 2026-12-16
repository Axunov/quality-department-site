"use client";

import { Link } from "@/i18n/routing";

import { CheckCircle2, ClipboardList, Inbox, RefreshCw, Search, Settings2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { areaRole, portalAreas, portalRoute, type PortalArea } from "@/lib/supplements/portal";
import { getSupplementCopy, portalText, type CopyKey, type SupplementLocale } from "@/lib/supplements/copy";
import { createWorkspaceClient, evidenceUrl, uploadEvidence, workspaceRpc, type Upload } from "@/lib/supplements/workspace-api";
import type { Inputs, Mutation, Run, State, Status } from "@/lib/supplements/workspace-types";
import { AuthForm } from "@/components/portals/supplements/auth-form";
import { People, StaffEnrollmentForm } from "@/components/portals/supplements/staff";
import { Button, Field, formString } from "@/components/portals/supplements/form-parts";
import { Dossier, NewApplication } from "@/components/portals/supplements/dossier";
import { AccountingExportTable } from "@/components/portals/supplements/accounting";
import { DocumentPreview } from "@/components/portals/supplements/document-preview";
import { evaluationUi } from "@/lib/supplements/interface-copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";

const failures: CopyKey[] = ["access_denied", "invalid_input", "invalid_file", "missing_documents", "missing_reference", "invalid_score", "duplicate_year", "fileError", "authError", "emailUnconfirmed", "mailRestricted", "mailRateLimited", "invalidCredentials", "stale_review"];

export function Workspace({ locale, url, publishableKey, area }: { locale: SupplementLocale; url: string; publishableKey: string; area: PortalArea }) {
  const t = getSupplementCopy(locale);
  const copy = portalText[locale];
  const ui = evaluationUi[locale];
  const client = useMemo(() => createWorkspaceClient(url, publishableKey), [url, publishableKey]);
  const rpc = useMemo(() => workspaceRpc(client), [client]);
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
  const unsavedEvidence = useRef(false);
  const trackUnsaved = useCallback((dirty: boolean) => { unsavedEvidence.current = dirty; }, []);
  const canLeave = () => !unsavedEvidence.current || window.confirm(ui.discard);
  const selectCase = (id: string) => {
    if (!actionLock.current && selected !== id && canLeave()) setSelected(id);
  };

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
    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [identity, recovery, area, refresh]);

  async function work(action: () => Promise<void>, message?: CopyKey) {
    if (actionLock.current) return false;
    actionLock.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      if (message) setNotice(message);
      return true;
    } catch (problem) {
      const key = problem instanceof Error ? problem.message : "";
      setError(failures.find(failure => failure === key) ?? "failed");
      if (identity && (key === "stale_review" || key === "access_denied")) await refresh(identity).catch(() => {});
      return false;
    } finally {
      actionLock.current = false;
      setBusy(false);
    }
  }

  async function mutate<Action extends Mutation>(op: Action, data: Inputs[Action]) {
    const result = await rpc(op, data);
    if (result?.id) setSelected(result.id);
    if (identity) await refresh(identity);
    if (op === "save_review") setReviewReset(previous => previous + 1);
  }
  const run: Run = async (op, data) => { await work(() => mutate(op, data), op === "save_review" ? "reviewDraftSaved" : "ok"); };
  const upload: Upload = (app, files) => uploadEvidence(client, app, files);
  const [preview, setPreview] = useState<{ identity: string; file: string; title: string } | null>(null);
  const open = (file: string, title: string) => {
    if (identity) setPreview({ identity, file, title });
  };
  const getPreviewUrl = useCallback((path: string, download = false) => evidenceUrl(client, path, download), [client]);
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
  const status = error ? <p className="ranking-error" role="alert">{error === "missing_documents" ? facultyCopy[locale].noEvidence : t(error)}</p>
    : notice ? <p className="ranking-notice" role="status">{t(notice)}</p> : null;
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
  else if (wrongArea) content = <div className="evaluation-stack">
    <p className="ranking-notice">{copy.roleMismatch}</p>
    {ownArea && <Link className="evaluation-text-link" href={portalRoute(ownArea)}>{copy[ownArea]}</Link>}
  </div>;
  else if (role !== "teacher" && accountRole !== role) content = <div className="evaluation-stack">
    <p className="ranking-notice">{t("staffAccessMissing")}</p>
    <Link className="evaluation-text-link" href={portalRoute(ownArea ?? "teacher")}>{copy[ownArea ?? "teacher"]}</Link>
    <Button disabled={busy} onClick={() => void work(() => refresh(identity))}>{t("retry")}</Button>
  </div>;
  else if (!state.profile) content = <form className="evaluation-stack" onSubmit={event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run("onboard", { name: formString(data, "name"), department: formString(data, "department") });
  }}>
    <div className="evaluation-grid">
      <Field label={t("fullName")}><input name="name" autoComplete="name" minLength={3} maxLength={160} required /></Field>
      <Field label={t("department")}><input name="department" minLength={2} maxLength={160} required /></Field>
    </div><Button primary disabled={busy}>{t("activate")}</Button>
  </form>;
  else if (!state.profile.active) content = <p className="ranking-notice">{t("pending")}</p>;
  else if (area === "registration") content = <Link className="evaluation-text-link" href={portalRoute(ownArea ?? "teacher")}>{copy[ownArea ?? "teacher"]}</Link>;
  else if (state.staff_email_confirmation_required) content = <p className="ranking-notice">{t("emailUnconfirmed")}</p>;
  else {
    const profile = state.profile;
    const applications = state.applications;
    const app = applications.find(item => item.id === selected);
    const needle = query.trim().toLocaleLowerCase(locale);
    const filtered = applications.filter(item => (!statusFilter || item.status === statusFilter)
      && [item.name,item.faculty,item.department,item.academic_year].join(" ").toLocaleLowerCase(locale).includes(needle));
    const displayed = app;
    const pendingCount = applications.filter(item => item.status === "submitted" || item.status === "reviewed").length;
    const approvedCount = applications.filter(item => item.status === "approved").length;
    content = <>
      <div className="evaluation-workspace-identity">
        <div><strong>{profile.name}</strong><p>{profile.department}</p></div>
        <span>{t(role)}</span>
      </div>
      {role !== "accountant" && <dl className="my-4 grid gap-2 sm:grid-cols-3">
        {([[ClipboardList,ui.register,applications.length],[Inbox,ui.queue,pendingCount],[CheckCircle2,ui.completed,approvedCount]] as const).map(([Icon,label,value]) =>
          <div key={label} className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-xl border border-border bg-[var(--surface-soft)] px-3 py-2.5">
            <Icon size={19} className="text-[var(--primary)] [.dark_&]:text-blue-200" aria-hidden />
            <div><dt className="text-sm text-[var(--muted)]">{label}</dt><dd className="text-xl font-bold tabular-nums">{value}</dd></div>
          </div>)}
      </dl>}
      {role === "admin" && <details className="evaluation-workspace-settings">
        <summary><Settings2 size={18} aria-hidden />{t("staff")}</summary>
        <StaffEnrollmentForm t={t} entries={state.staff_enrollments ?? []} run={run} busy={busy} />
        <People locale={locale} users={state.people} run={run} busy={busy} />
      </details>}
      {role === "accountant" && <AccountingExportTable locale={locale} payments={state.payments} run={run} busy={busy} />}
      {role !== "accountant" && <div className="evaluation-workspace-grid">
        <aside className="evaluation-registry">
          <div className="evaluation-registry-heading">
            <h3>{t(role === "teacher" ? "mine" : "cases")}</h3>

          </div>
          {role === "teacher" ? <button type="button" className="evaluation-primary evaluation-case-button"
            aria-pressed={selected === "new"} disabled={busy} onClick={() => selectCase("new")}>{t("newCase")}</button> : <>
            <p className="portal-muted">{t("registryOpen")} <strong>{pendingCount}</strong></p>
            <label className="evaluation-registry-search"><Search size={16} aria-hidden />
              <input type="search" aria-label={t("searchCases")} placeholder={t("searchCases")} value={query}
                onChange={event => {
                  if (!canLeave()) return;
                  setQuery(event.target.value);setSelected("");
                }} />
            </label>
            <Field label={t("filterStatus")}><select value={statusFilter} onChange={event => {
              if (!canLeave()) return;
              setStatusFilter(event.target.value as Status | "");setSelected("");
            }}>
              <option value="">{t("allStatuses")}</option>
              {(["submitted","reviewed","revision","approved","denied"] as const).map(status => <option key={status} value={status}>{t(status)}</option>)}
            </select></Field>
          </>}
          {!filtered.length && <p className="portal-muted">{t("noCases")}</p>}
          {filtered.map(item => <button type="button" key={item.id} className="evaluation-registry-case"
            aria-pressed={selected !== "new" && displayed?.id === item.id} disabled={busy} onClick={() => selectCase(item.id)}>
            <strong>{item.owner_id !== profile.id ? item.name : item.academic_year}</strong>
            <span>{item.can_claim ? t("sharedQueue") : item.review_draft ? t("reviewDraftSaved") : t(item.status)}</span>
          </button>)}
        </aside>
        <div className="evaluation-workspace-detail">
          {selected === "new" && role === "teacher" ? <NewApplication locale={locale} run={run} busy={busy} />
            : displayed ? <Dossier key={displayed.id + displayed.status + String(reviewReset)} app={displayed} profile={profile} people={state.people}
              locale={locale} busy={busy} run={run} upload={upload} open={open} onUnsaved={trackUnsaved}
              publicationNotes={applications.filter(item=>item.owner_id===profile.id&&item.id!==displayed.id)
                .flatMap(item=>item.evidence.filter(entry=>entry.criterion==="7").map(entry=>entry.note))}
              saveEvidence={build => work(async () => mutate("evidence", await build()), "ok")} />
              : <div className="evaluation-workspace-empty"><Inbox size={27} aria-hidden />{t("chooseCase")}</div>}
        </div>
      </div>}
    </>;
  }
  return <section className="portal-panel" id="supplement-account" aria-busy={busy}>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <h2>{identity && state?.profile?.active && !wrongArea && area !== "registration" ? ui.workspace : t("account")}</h2>
      <div className="ranking-row">
      {identity && state?.profile?.active && area !== "registration" &&
        <Button disabled={busy} onClick={() => void work(() => refresh(identity))}><RefreshCw size={16} aria-hidden />{t("refreshRegistry")}</Button>}
      {identity && <Button disabled={busy} onClick={() => {
        if (!canLeave()) return;
        void work(async () => {
          await authResult(client.auth.signOut({ scope:"local" }));
          setRecovery(false);
        });
      }}>{t("signOut")}</Button>}
      </div>
    </div>
    {status}{content}
    {preview && preview.identity === identity && <DocumentPreview key={preview.file} file={preview.file} title={preview.title} locale={locale}
      getUrl={getPreviewUrl} onClose={() => setPreview(null)} />}
  </section>;
}
