"use client";

import { useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { facultyRubric, facultySections, sectionMax, sectionScore, type Scores } from "@/lib/supplements/faculty";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import type { SupplementLocale } from "@/lib/supplements/copy";

export type Criterion = typeof facultyRubric[number];

export function SectionCards({ locale, scores }: { locale: SupplementLocale; scores?: Scores }) {
  const t = facultyCopy[locale];
  return <div className="evaluation-metrics">
    {facultySections.map(section => <div className="evaluation-metric" key={section}>
      <strong>{scores ? `${sectionScore(section,scores)} / ` : ""}{sectionMax(section)}</strong><span>{t[section]}</span>
    </div>)}
  </div>;
}

type ReviewDisplay = { scores: Scores; renderScore: (item: Criterion) => ReactNode; firstCriterion?: string };

export function CriterionChecklist({ locale, renderItem, review }: {
  locale: SupplementLocale; renderItem?: (item: Criterion) => ReactNode; review?: ReviewDisplay;
}) {
  const t = facultyCopy[locale];
  return <section className="evaluation-stack" aria-label={t.sections}>
    {facultySections.map(section => <details key={section} open className={review ? "evaluation-review-section" : "evaluation-item"}>
      {review ? <summary className="evaluation-review-section-heading">
        <span>{t[section]}</span><span className="evaluation-criterion-points">{sectionScore(section,review.scores)} / {sectionMax(section)}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </summary> : <summary>{t[section]} · {sectionMax(section)}</summary>}
      <ul className={review ? "evaluation-review-list" : "evaluation-criterion-list"}>
        {facultyRubric.filter(item => item.section === section).map(item => {
          const description = <>
            <p className="evaluation-criterion-detail">{item.detail[locale]}</p>
            {item.id === "1.2" && <p className="portal-muted">{t.survey}</p>}
          </>;
          if (review) return <li key={item.id}>
            <details className="evaluation-review-criterion" open={item.id === review.firstCriterion}>
              <summary className="evaluation-review-criterion-heading">
                <span className="evaluation-criterion-id">{item.id}</span>
                <strong>{item.title[locale]}</strong>
                <span className="evaluation-criterion-points">{review.scores[item.id] ?? 0} / {item.max}</span>
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <div className="evaluation-review-criterion-body">
                <div className="evaluation-criterion-materials">{description}{renderItem?.(item)}</div>
                <div className="evaluation-criterion-scoring">{review.renderScore(item)}</div>
              </div>
            </details>
          </li>;
          return <li key={item.id}>
            <div className="evaluation-criterion-heading">
              <span className="ranking-tag">{item.id}</span><strong>{item.title[locale]}</strong>
              <span className="ranking-tag">0–{item.max} {t.score.toLocaleLowerCase(locale)}</span>
            </div>
            {description}
            {renderItem?.(item)}
          </li>;
        })}
      </ul>
    </details>)}
  </section>;
}

export function WorkChecklist({ locale, completed, renderItem }: {
  locale: SupplementLocale;
  completed: ReadonlySet<string>;
  renderItem: (item: Criterion) => ReactNode;
}) {
  const t = facultyCopy[locale];
  const [section, setSection] = useState<(typeof facultySections)[number]>(facultySections[0]);
  const id = useId();
  const keys = useRef(new Map<string, HTMLButtonElement>());
  return <section className="evaluation-stack" aria-label={t.sections}>
    <div role="tablist" aria-label={t.sections} className="flex gap-2 overflow-x-auto border-b border-border pb-2">
      {facultySections.map((group, index) => {
        const criteria = facultyRubric.filter(item => item.section === group);
        const count = criteria.filter(item => completed.has(item.id)).length;
        return <button key={group} type="button" role="tab" id={id+"-"+group} aria-controls={id+"-panel-"+group}
          aria-selected={section === group} tabIndex={section === group ? 0 : -1}
          ref={node => { if (node) keys.current.set(group,node); else keys.current.delete(group); }}
          className="flex shrink-0 items-center gap-2 rounded-lg border border-border px-3 py-2 text-left text-sm font-semibold aria-selected:border-[var(--primary-light)] aria-selected:bg-[var(--surface-soft)]"
          onClick={() => setSection(group)}
          onKeyDown={event => {
            const size = facultySections.length;
            const target = event.key === "ArrowRight" ? (index+1)%size :
              event.key === "ArrowLeft" ? (index+size-1)%size :
              event.key === "Home" ? 0 : event.key === "End" ? size-1 : null;
            if (target === null) return;
            event.preventDefault();
            const next = facultySections[target];
            setSection(next);
            keys.current.get(next)?.focus();
          }}>
          {t[group]} <span className="ranking-tag">{count}/{criteria.length}</span>
        </button>;
      })}
    </div>
    {facultySections.map(group => <div key={group} role="tabpanel" id={id+"-panel-"+group}
      aria-labelledby={id+"-"+group} hidden={section !== group}>
      <ul className="evaluation-criterion-list">
        {facultyRubric.filter(item => item.section === group).map(item => <li key={item.id}>
          <div className="evaluation-criterion-heading">
            <span className="ranking-tag">{item.id}</span><strong>{item.title[locale]}</strong>
            <span className="evaluation-criterion-points">0–{item.max} {t.score.toLocaleLowerCase(locale)}</span>
          </div>
          <p className="evaluation-criterion-detail">{item.detail[locale]}</p>
          {item.id === "1.2" && <p className="portal-muted">{t.survey}</p>}
          {renderItem(item)}
        </li>)}
      </ul>
    </div>)}
  </section>;
}
