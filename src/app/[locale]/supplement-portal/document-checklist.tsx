import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { facultyRubric, facultySections, sectionMax, sectionScore, type Scores } from "@/lib/supplements/faculty";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import type { SupplementLocale } from "@/lib/supplements/copy";
import { supplementStyles as styles } from "@/components/portals/styles";

export type Criterion = typeof facultyRubric[number];

export function SectionCards({ locale, scores }: { locale: SupplementLocale; scores?: Scores }) {
  const t = facultyCopy[locale];
  return <div className={styles.metrics}>
    {facultySections.map(section => <div className={styles.metric} key={section}>
      <strong>{scores ? `${sectionScore(section,scores)} / ` : ""}{sectionMax(section)}</strong><span>{t[section]}</span>
    </div>)}
  </div>;
}

type ReviewDisplay = { scores: Scores; renderScore: (item: Criterion) => ReactNode; firstCriterion?: string };

export function CriterionChecklist({ locale, renderItem, review }: {
  locale: SupplementLocale; renderItem?: (item: Criterion) => ReactNode; review?: ReviewDisplay;
}) {
  const t = facultyCopy[locale];
  return <section className={styles.stack} aria-label={t.sections}>
    {facultySections.map(section => <details key={section} open className={review ? styles.reviewSection : styles.item}>
      {review ? <summary className={styles.reviewSectionHeading}>
        <span>{t[section]}</span><span className={styles.criterionPoints}>{sectionScore(section,review.scores)} / {sectionMax(section)}</span>
        <ChevronDown size={17} aria-hidden="true" />
      </summary> : <summary>{t[section]} · {sectionMax(section)}</summary>}
      <ul className={review ? styles.reviewList : styles.criterionList}>
        {facultyRubric.filter(item => item.section === section).map(item => {
          const description = <>
            <p className={styles.criterionDetail}>{item.detail[locale]}</p>
            {item.id === "1.2" && <p className={styles.help}>{t.survey}</p>}
          </>;
          if (review) return <li key={item.id}>
            <details className={styles.reviewCriterion} open={item.id === review.firstCriterion}>
              <summary className={styles.reviewCriterionHeading}>
                <span className={styles.criterionId}>{item.id}</span>
                <strong>{item.title[locale]}</strong>
                <span className={styles.criterionPoints}>{review.scores[item.id] ?? 0} / {item.max}</span>
                <ChevronDown size={17} aria-hidden="true" />
              </summary>
              <div className={styles.reviewCriterionBody}>
                <div className={styles.criterionMaterials}>{description}{renderItem?.(item)}</div>
                <div className={styles.criterionScoring}>{review.renderScore(item)}</div>
              </div>
            </details>
          </li>;
          return <li key={item.id}>
            <div className={styles.criterionHeading}>
              <span className={styles.status}>{item.id}</span><strong>{item.title[locale]}</strong>
              <span className={styles.status}>0–{item.max} {t.score.toLocaleLowerCase(locale)}</span>
            </div>
            {description}
            {renderItem?.(item)}
          </li>;
        })}
      </ul>
    </details>)}
  </section>;
}
