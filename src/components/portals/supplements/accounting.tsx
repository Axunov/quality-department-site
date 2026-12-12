"use client";

import { Download, FileText } from "lucide-react";
import { useState } from "react";
import { evaluationUi } from "@/lib/supplements/interface-copy";
import { maxFacultyScore } from "@/lib/supplements/faculty";
import type { Payment, Run } from "@/lib/supplements/workspace-types";
import { Button, Field, formString, handleForm } from "./form-parts";
import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { supplementStyles as styles } from "@/components/portals/styles";

export function Accounting({ payments, locale, busy, run }: { payments: Payment[]; locale: SupplementLocale; busy: boolean; run: Run }) {
  const c = getSupplementCopy(locale);
  const t = facultyCopy[locale];
  const ui = evaluationUi[locale];
  const [printing, setPrinting] = useState(false);
  const [failed, setFailed] = useState(false);
  async function print() {
    setPrinting(true);
    setFailed(false);
    try {
      const { downloadAccountingPdf } = await import("@/lib/supplements/accounting-pdf");
      await downloadAccountingPdf(payments, locale);
    } catch { setFailed(true); }
    finally { setPrinting(false); }
  }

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
    <div className="rounded-xl border border-border bg-[var(--surface-soft)] p-4">
      <h3 className="text-lg font-bold">{t.report}</h3><p className={styles.help}>{t.reportInfo}</p>
      <div className={`mt-3 ${styles.row}`}>
        <Button primary disabled={printing || !payments.length} onClick={() => void print()}><FileText size={17} aria-hidden />{printing ? c("loading") : ui.print}</Button>
        <Button disabled={!payments.length} onClick={download}><Download size={17} aria-hidden />{c("export")}</Button>
      </div>
    </div>
    {failed && <p className={styles.error} role="alert">{ui.reportError}</p>}
    {!payments.length && <p className={styles.help}>{c("noCases")}</p>}
    {payments.map(row => <div className={styles.item} key={row.id}>
      <strong>{row.name} · {row.department} · {row.total} / {maxFacultyScore}</strong>
      <p>{row.academic_year} · {row.decision_ref}</p>
      {row.booked_ref ? <p>{t.received} · {row.booked_ref}</p> : <form className={styles.row}
        onSubmit={handleForm(data => run("book",{id:row.id,ref:formString(data,"ref")}))}>
        <Field label={t.receipt}><input name="ref" minLength={2} maxLength={180} required /></Field>
        <Button primary disabled={busy}>{t.record}</Button>
      </form>}
    </div>)}
  </section>;
}
