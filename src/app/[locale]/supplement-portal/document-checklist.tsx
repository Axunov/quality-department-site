"use client";

import { useId, useState, type ReactNode } from "react";
import { documentText, evidenceHints, getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import { supplementCriteria, type EvidenceInput } from "@/lib/supplements/calculation";
import { criterionReference } from "@/lib/supplements/documents";
import styles from "./supplements.module.css";

export function CriterionChecklist({ locale, results = [], renderForm }: {
  locale: SupplementLocale;
  results?: EvidenceInput[];
  renderForm?: (criterion: string) => ReactNode;
}) {
  const t = documentText[locale];
  const c = getSupplementCopy(locale);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const formId = useId();
  const term = query.trim().toLocaleLowerCase(locale);
  const matches = supplementCriteria.filter(item => {
    const title = item.label[locale];
    const hint = evidenceHints[item.group]?.[locale] ?? "";
    return `${title} ${hint} ${criterionReference(item.id,item.group)} ${item.group}`.toLocaleLowerCase(locale).includes(term);
  });
  const visible = active && !matches.some(item => item.id === active)
    ? supplementCriteria.filter(item => item.id === active || matches.includes(item))
    : matches;

  return <section className={styles.stack} aria-label={t.criteria}>
    <h3>{t.criteria}</h3>
    <p className={styles.help}>{t.choose}</p>
    <label className={styles.field}>{t.search}<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
    {!matches.length && <p className={styles.help} role="status">{t.noMatches}</p>}
    {(["monthly", "one_time"] as const).map(kind => {
      const rows = visible.filter(item => item.kind === kind);
      if (!rows.length) return null;
      return <details key={kind} open className={styles.item}>
        <summary>{c(kind)} · {rows.length}</summary>
        <ul className={styles.criterionList}>
          {rows.map(item => {
            const count = results.filter(result => result.criterion === item.id).length;
            const current = active === item.id;
            return <li key={item.id}>
              <div className={styles.criterionHeading}>
                <span className={styles.status}>{criterionReference(item.id, item.group)}</span>
                <strong>{item.label[locale]}</strong>
              </div>
              <p className={styles.help}>{evidenceHints[item.group]?.[locale]}</p>
              {count > 0 && <p className={styles.help}>{t.savedResults} · {count}</p>}
              {renderForm && <button type="button" className={styles.button}
                aria-expanded={current} aria-controls={current ? formId : undefined}
                onClick={() => setActive(current ? "" : item.id)}>{current ? t.closeResult : t.addResult}</button>}
              {current && <div id={formId}>{renderForm?.(item.id)}</div>}
            </li>;
          })}
        </ul>
      </details>;
    })}
  </section>;
}
