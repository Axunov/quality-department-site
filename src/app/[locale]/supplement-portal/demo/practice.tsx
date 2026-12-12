"use client";

import { useState } from "react";
import { allowedScoreChoices, maxFacultyScore, totalFacultyScore, type Scores } from "@/lib/supplements/faculty";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import type { SupplementLocale } from "@/lib/supplements/copy";
import { CriterionChecklist, SectionCards } from "../document-checklist";
import { supplementStyles as styles } from "@/components/portals/styles";

export default function Practice({ locale }: { locale: SupplementLocale }) {
  const t = facultyCopy[locale];
  const [scores,setScores] = useState<Scores>({});
  const [defense,setDefense] = useState(false);
  const [award,setAward] = useState(false);
  const total = totalFacultyScore(scores,defense,award);
  return <section className={styles.panel}>
    <div className={styles.stack}>
      <p className={styles.metric} role="status"><strong>{total} / {maxFacultyScore}</strong>{t.total}</p>
      <SectionCards locale={locale} scores={scores} />
      <label className={styles.check}><input type="checkbox" checked={defense} onChange={e => setDefense(e.target.checked)} />{t.defense}</label>
      <label className={styles.check}><input type="checkbox" checked={award} onChange={e => setAward(e.target.checked)} />{t.award}</label>
      <p className={styles.help}>{t.cap}</p>
      <button className={styles.button} type="button" onClick={() => {setScores({});setDefense(false);setAward(false);}}>{t.reset}</button>
      <CriterionChecklist locale={locale} renderItem={item => {
        const choices = allowedScoreChoices[item.id];
        const update = (value: string) => setScores(previous => ({...previous,[item.id]:Math.min(item.max,Math.max(0,Number(value)))}));
        return <label className={styles.field}>{t.score} · {item.id}
          {choices ? <select value={scores[item.id] ?? 0} onChange={e => update(e.target.value)}>
            {choices.map(score => <option key={score}>{score}</option>)}
          </select> : <input type="number" min={0} max={item.max} step="0.01" value={scores[item.id] ?? 0} onChange={e => update(e.target.value)} />}
        </label>;
      }} />
    </div>
  </section>;
}
