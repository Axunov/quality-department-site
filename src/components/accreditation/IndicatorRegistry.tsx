"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { createClient } from "@/lib/supabase/client";
import { accreditationUi } from "@/lib/accreditation/ui";
import type { ComplexIndicator } from "@/lib/accreditation/complexData";
import type { Locale } from "@/lib/accreditation/specialData";
import { deadlineFilter, deadlineMatches, indicatorStatuses, registryCopy, statusFilter } from "@/lib/accreditation/workspace";
import { normalizeUzbekSearch } from "@/lib/uzbekAlphabet";
import RegistryFilters, { type RegistryFilterState } from "./RegistryFilters";
import { SelfAssessmentExport } from "./SelfAssessmentExport";
import { IndicatorDetail } from "./IndicatorDetail";

export type RegistryState = { id: string; code: string; status: string; completion_percent: number; responsible_user_id: string | null; due_date: string | null; priority: string };
export type RegistryProps = { locale: Locale; initialQ?: string; initialScope?: string; initialStatus?: string; initialDeadline?: string; initialIndicator?: string };
type View = "table" | "kanban" | "timeline";
const views: View[] = ["table", "kanban", "timeline"];
const pageSize = 25;

export function IndicatorRegistry({ locale, projectCode, indicators, initialQ="", initialScope="all", initialStatus="", initialDeadline="", initialIndicator="" }:
  RegistryProps & { projectCode: string; indicators: ComplexIndicator[] }) {
  const t = useTranslations("AccreditationUpgrade");
  const ui = accreditationUi[locale], copy = registryCopy[locale];
  const client = useMemo(() => createClient(), []);
  const [snapshot, setSnapshot] = useState<{rows: RegistryState[]; user: string | null; approved: boolean} | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(initialIndicator);
  const [view, setView] = useState<View>("table");
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState<RegistryFilterState>({
    q: initialQ, scope: initialScope === "mine" ? "mine" : "all", status: statusFilter(initialStatus), deadline: deadlineFilter(initialDeadline), indicator: initialIndicator,
  });
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [{data:{user}}, project] = await Promise.all([
          client.auth.getUser(),
          client.from("accreditation_v3_projects").select("id").eq("code", projectCode).maybeSingle(),
        ]);
        if (project.error) throw project.error;
        const queries = [
          project.data ? client.from("accreditation_v3_indicators").select("id,code,status,completion_percent,responsible_user_id,due_date,priority").eq("project_id", project.data.id) : null,
          user ? client.from("accreditation_v3_profiles").select("approval_status,is_active").eq("user_id", user.id).maybeSingle() : null,
        ] as const;
        const [states, profile] = await Promise.all(queries);
        if (states?.error) throw states.error;
        if (active) {
          setSnapshot({ rows: states?.data ?? [], user: user?.id ?? null, approved: Boolean(profile?.data?.is_active && profile.data.approval_status === "approved") });
          setFailed(false);
        }
      } catch { if (active) setFailed(true); }
    }
    void load();
    return () => { active = false; };
  }, [client, projectCode, attempt]);
  const states = new Map(snapshot?.rows.map(row => [row.code, row]));
  const labels: Record<string,string> = {approved:ui.approved,review:ui.review,revision:ui.revision,in_progress:ui.inProgress};
  const label = (status: string) => labels[status] ?? ui.notStarted;
  const needle = normalizeUzbekSearch(filters.q.trim());
  const matches = indicators.filter(item => {
    const state = states.get(item.code);
    return (!filters.indicator || filters.indicator === item.code)
      && (!needle || normalizeUzbekSearch(Object.values(item).join(" ")).includes(needle))
      && (filters.scope === "all" || !!snapshot?.user && state?.responsible_user_id === snapshot.user)
      && (filters.status === "all" || (state?.status ?? "draft") === filters.status)
      && deadlineMatches(filters.deadline, state);
  });
  const sorted = view === "timeline" ? [...matches].sort((a,b) =>
    (states.get(a.code)?.due_date ?? "9999").localeCompare(states.get(b.code)?.due_date ?? "9999") ||
    a.code.localeCompare(b.code,locale,{numeric:true})) : matches;
  const current = matches.find(item => item.code === selected) ?? sorted[page*pageSize];
  const currentState = current && states.get(current.code);
  const slice = sorted.slice(page * pageSize, (page + 1) * pageSize);
  function select(code: string) {
    setSelected(code);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => document.getElementById("indicator-work-area")?.focus());
    }
  }
  const itemLink = (item: ComplexIndicator, showStatus = true) => <button type="button" onClick={() => select(item.code)}
    aria-pressed={current?.code === item.code}
    className="grid w-full min-w-0 gap-1 rounded-lg border border-border bg-card px-3 py-2.5 text-start text-sm hover:border-brand aria-pressed:border-brand aria-pressed:bg-secondary">
    <span className="font-bold text-brand">{item.code}{showStatus && <span className="ms-2 font-normal text-muted-foreground">{label(states.get(item.code)?.status ?? "draft")}</span>}</span>
    <span className="line-clamp-2">{item.indicator}</span>
  </button>;

  return <section className="mt-6 grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(17rem,.85fr)_minmax(0,1.45fr)]">
    <div className="grid min-w-0 gap-3">
      <RegistryFilters locale={locale} filters={filters} onChange={next => { setFilters(next); setPage(0); setSelected(""); }}
        label={label} total={matches.length} loading={!snapshot && !failed} />
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("view")}>
        {views.map(key => <button key={key} type="button" className="campus-filter" aria-pressed={view === key}
          onClick={() => { setView(key); setPage(0); }}>{t(key)}</button>)}
      </div>
      {snapshot?.user && snapshot.rows.some(row=>row.responsible_user_id===snapshot.user) &&
        <SelfAssessmentExport client={client} user={snapshot.user} project={projectCode} indicators={new Map(indicators.map(item=>[item.code,item]))}/>}
      {failed && <p role="alert" className="ranking-error">{copy.error} <button type="button" className="campus-filter" onClick={() => setAttempt(v=>v+1)}>{t("retry")}</button></p>}
      {!!snapshot && !matches.length && <p role="status" className="campus-card">{copy.empty}</p>}
      {!!snapshot && view === "table" && slice.length > 0 && <table className="w-full text-sm">
        <caption className="sr-only">{t("table")}</caption>
        <thead><tr><th scope="col" className="pb-2 text-start">{ui.indicators}</th></tr></thead>
        <tbody>{slice.map(item => <tr key={item.code}><td className="pb-2">{itemLink(item)}</td></tr>)}</tbody>
      </table>}
      {!!snapshot && view === "kanban" && <div className="grid gap-2">
        {indicatorStatuses.map(status => {
          const items = matches.filter(item => (states.get(item.code)?.status ?? "draft") === status);
          return <details key={status} open={items.some(item => item.code === current?.code)} className="rounded-xl border border-border bg-secondary p-2.5">
            <summary className="px-1 py-2 text-sm font-bold">{label(status)} · {items.length}</summary>
            <ul className="grid max-h-72 gap-2 overflow-y-auto">{items.map(item => <li key={item.code}>{itemLink(item,false)}</li>)}</ul>
          </details>;
        })}
      </div>}
      {!!snapshot && view === "timeline" && <ol className="ms-2 grid gap-3 border-s border-border ps-3">
        {slice.map((item,i) => {
          const date = states.get(item.code)?.due_date;
          const previous = slice[i-1];
          return <li key={item.code}>
            {(!previous || states.get(previous.code)?.due_date !== date) && <p className="mb-1 text-sm font-bold text-brand">{date ? <time dateTime={date}>{date}</time> : t("noDate")}</p>}
            {itemLink(item)}
          </li>;
        })}
      </ol>}
      {!!snapshot && view !== "kanban" && matches.length > pageSize && <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="campus-filter" disabled={!page} onClick={() => {setPage(v=>v-1);setSelected("");}}>{copy.previous}</button>
        <span className="text-sm">{page+1} / {Math.ceil(matches.length/pageSize)}</span>
        <button type="button" className="campus-filter" disabled={(page+1)*pageSize>=matches.length} onClick={() => {setPage(v=>v+1);setSelected("");}}>{copy.next}</button>
      </div>}
    </div>
    <div id="indicator-work-area" tabIndex={-1} className="min-w-0 scroll-mt-32">
      {current && snapshot && <IndicatorDetail key={current.code} item={current} state={currentState} client={client}
        locale={locale} projectCode={projectCode} access={snapshot.user} writable={snapshot.approved && currentState?.responsible_user_id === snapshot.user}
        refresh={() => setAttempt(v=>v+1)} />}
    </div>
  </section>;
}
