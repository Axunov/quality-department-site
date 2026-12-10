import type { ReactNode } from "react";
import { facultyRubric, facultySections, sectionMax, sectionScore, type Scores } from "@/lib/supplements/faculty";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import type { SupplementLocale } from "@/lib/supplements/copy";
import styles from "./supplements.module.css";

type Criterion = typeof facultyRubric[number];

export function SectionCards({ locale, scores }: { locale: SupplementLocale; scores?: Scores }) {
  const t = facultyCopy[locale];
  return <div className={styles.metrics}>
    {facultySections.map(section => <div className={styles.metric} key={section}>
      <strong>{scores ? `${sectionScore(section,scores)} / ` : ""}{sectionMax(section)}</strong><span>{t[section]}</span>
    </div>)}
  </div>;
}

export function CriterionChecklist({ locale, renderItem }: { locale: SupplementLocale; renderItem?: (item: Criterion) => ReactNode }) {
  const t = facultyCopy[locale];
  return <section className={styles.stack} aria-label={t.sections}>
    {facultySections.map(section => <details key={section} open className={styles.item}>
      <summary>{t[section]} · {sectionMax(section)}</summary>
      <ul className={styles.criterionList}>
        {facultyRubric.filter(item => item.section === section).map(item => <li key={item.id}>
          <div className={styles.criterionHeading}>
            <span className={styles.status}>{item.id}</span><strong>{item.title[locale]}</strong>
            <span className={styles.status}>0–{item.max} {t.score.toLocaleLowerCase(locale)}</span>
          </div>
          <p className={styles.criterionDetail}>{item.detail[locale]}</p>
          {item.id === "1.2" && <p className={styles.help}>{t.survey}</p>}
          {renderItem?.(item)}
        </li>)}
      </ul>
    </details>)}
  </section>;
}
