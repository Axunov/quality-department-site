"use client";

import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { criterionLimit, degreeCap } from "@/lib/supplements/calculation";
import { getSupplementCopy, portalText, type SupplementLocale } from "@/lib/supplements/copy";
import styles from "../supplements.module.css";
import { practiceText } from "./copy";

const stages = [
  { key: "registration", area: "registration" },
  { key: "activation", area: "administration" },
  { key: "submission", area: "teacher" },
  { key: "assignment", area: "administration" },
  { key: "review", area: "commission" },
  { key: "decision", area: "council" },
  { key: "payroll", area: "accounting" },
] as const;

const initial = {
  step: 0, diploma: false, recommendation: false, evidence: false, correction: false, returned: false,
  paper: false, talk: false, monthly: 20, oneTime: 15, outcome: null as "booked" | "denied" | null,
};

function CheckOption({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className={styles.check}>
    <input type="checkbox" checked={checked} onChange={event => onChange(event.currentTarget.checked)} />{label}
  </label>;
}

export default function Practice({ locale }: { locale: SupplementLocale }) {
  const t = practiceText[locale];
  const c = getSupplementCopy(locale);
  const p = portalText[locale];
  const [state, setState] = useState(initial);
  const active = stages[state.step];
  const update = (patch: Partial<typeof initial>) => setState(current => ({ ...current, ...patch }));
  const next = () => update({ step: state.step + 1 });
  const total = state.monthly + state.oneTime;
  const cap = degreeCap.phd;
  const maxMonthly = criterionLimit("9-z2", 1);
  const maxOnce = criterionLimit("10-g", 1);
  const action = (label: string, onClick: () => void, disabled = false, secondary = false) =>
    <button type="button" onClick={onClick} disabled={disabled}
      className={`${styles.button} ${secondary ? "" : styles.primary}`}>{label}</button>;

  let content: ReactNode;
  if (state.outcome === "denied") content = <p className={styles.notice} role="status">{t.rejected}</p>;
  else if (state.outcome === "booked") content = <p className={styles.notice} role="status">{t.complete}</p>;
  else if (active.key === "registration") content = action(t.confirmEmail, next);
  else if (active.key === "activation") content = <>
    <p className={styles.help}>{t.requested}</p>{action(t.activate, next)}
  </>;
  else if (active.key === "submission") content = <>
    {state.returned && <p className={styles.notice}>{t.revisionNote}</p>}
    <fieldset className={styles.stack}>
      <legend>{t.documents}</legend>
      <CheckOption label={c("diploma")} checked={state.diploma} onChange={diploma => update({ diploma })} />
      <CheckOption label={c("recommendation")} checked={state.recommendation} onChange={recommendation => update({ recommendation })} />
      <CheckOption label={c("evidence")} checked={state.evidence} onChange={evidence => update({ evidence })} />
      {state.returned && <CheckOption label={t.correction} checked={state.correction} onChange={correction => update({ correction })} />}
    </fieldset>
    {action(c("submit"), () => update({ step: state.returned ? 4 : 3 }), !state.diploma || !state.recommendation || !state.evidence || (state.returned && !state.correction))}
  </>;
  else if (active.key === "assignment") content = <>
    <p className={styles.help}>{c("submitted")}</p>{action(c("assign"), next)}
  </>;
  else if (active.key === "review") content = <>
    <dl className={styles.exampleGrid}>
      <div><dt>{t.paper}</dt><dd>DEMO-001</dd></div>
      <div><dt>{t.talk}</dt><dd>DEMO-002</dd></div>
    </dl>
    <CheckOption label={t.checkedPaper} checked={state.paper} onChange={paper => update({ paper })} />
    <CheckOption label={t.checkedTalk} checked={state.talk} onChange={talk => update({ talk })} />
    <div className={styles.row}>
      {action(c("conclude"), next, !state.paper || !state.talk)}
      {action(c("returnCase"), () => update({ step: 2, returned: true, correction: false, paper: false, talk: false }), false, true)}
    </div>
  </>;
  else if (active.key === "decision") content = <>
    <div className={styles.grid}>
      <label className={styles.field}>{c("monthly")}
        <select value={state.monthly} onChange={event => update({ monthly: Number(event.currentTarget.value) })}>
          {[0, 10, maxMonthly].map(rate => <option key={rate} value={rate}>{rate}%</option>)}
        </select>
      </label>
      <label className={styles.field}>{c("one_time")}
        <select value={state.oneTime} onChange={event => update({ oneTime: Number(event.currentTarget.value) })}>
          {[0, 5, 10, 15, maxOnce].map(rate => <option key={rate} value={rate}>{rate}%</option>)}
        </select>
      </label>
    </div>
    <p className={total > cap ? styles.error : styles.help} role="status">
      {t.combined} · {total}% {total > cap && `· ${t.capExceeded}`}
    </p>
    <div className={styles.row}>
      {action(c("approve"), next, total > cap || !total)}
      {action(c("deny"), () => update({ outcome: "denied" }), false, true)}
    </div>
  </>;
  else content = <>
    <p className={styles.notice}>{t.approvalDate} · {total}%</p>
    <p className={styles.help}>{t.payrollNote}</p>
    {action(c("book"), () => update({ outcome: "booked" }))}
  </>;

  return <>
    <p className={styles.notice}>{t.noLive}</p>
    <div className={styles.practiceLayout}>
      <section className={styles.panel}>
        <h2>{t.progress}</h2>
        <ol className={styles.practiceSteps}>
          {stages.map((stage, index) => <li key={stage.key}
            aria-current={state.step === index && !state.outcome ? "step" : undefined}>
            <span aria-hidden>{index < state.step || state.outcome === "booked" ? <Check size={15} /> : index + 1}</span>
            {t[stage.key]}
          </li>)}
        </ol>
      </section>
      <section className={styles.panel}>
        <p className={styles.help}>{p[active.area]}</p>
        <h2>{t[active.key]}</h2>
        <dl className={styles.exampleGrid}>
          <div><dt>{c("fullName")}</dt><dd>{t.person}</dd></div>
          <div><dt>{c("degree")}</dt><dd>PhD</dd></div>
          {state.outcome === "booked" && <div><dt>{c("decisionRate")}</dt><dd>{total}%</dd></div>}
        </dl>
        <div className={styles.stack}>{content}</div>
      </section>
    </div>
    {state.step > 0 && action(t.reset, () => setState(initial), false, true)}
  </>;
}
