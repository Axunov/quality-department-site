import { getSupplementCopy, type SupplementLocale } from "./copy";
import { facultyCopy } from "./faculty-copy";
import { maxFacultyScore } from "./faculty";
import { evaluationUi } from "./interface-copy";
import type { Payment } from "./workspace-types";

export async function downloadAccountingPdf(payments: Payment[], locale: SupplementLocale) {
  const [pdf, response] = await Promise.all([import("jspdf"), fetch("/DejaVuSans.ttf")]);
  if (!response.ok) throw new Error("font");
  const font = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let start = 0; start < font.length; start += 8192) binary += String.fromCharCode(...font.subarray(start, start+8192));

  const doc = new pdf.jsPDF();
  const t = facultyCopy[locale];
  const c = getSupplementCopy(locale);
  const ui = evaluationUi[locale];
  const generated = new Intl.DateTimeFormat(locale === "uz" ? "uz-Latn-UZ" : locale, {
    dateStyle: "medium", timeZone: "Asia/Tashkent",
  }).format(new Date());
  doc.addFileToVFS("DejaVuSans.ttf", btoa(binary));
  doc.addFont("DejaVuSans.ttf", "DejaVu", "normal");
  doc.setFont("DejaVu");
  doc.setProperties({ title: t.report });
  let y = 0;

  function drawHeader() {
    doc.setFillColor(13, 38, 70);
    doc.rect(0, 0, 210, 23, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.text(t.report, 15, 14, { maxWidth: 180 });
    doc.setTextColor(36, 56, 83);
    doc.setFontSize(9);
    doc.text(`${ui.generated} · ${generated}`, 15, 30);
    y = 41;
  }

  drawHeader();
  for (const [index, row] of payments.entries()) {
    doc.setFontSize(10);
    const lines = [
      `${index+1}. ${row.name} · ${row.department}`,
      `${c("year")} · ${row.academic_year}     ${t.total} · ${row.total ?? "—"} / ${maxFacultyScore}`,
      `${t.decisionRef} · ${row.decision_ref ?? "—"}`,
      row.booked_ref ? `${t.received} · ${row.booked_ref}` : ui.notReceived,
    ].flatMap(line => doc.splitTextToSize(line, 176) as string[]);
    if (y + 5 * lines.length + 5 > 280) { doc.addPage(); drawHeader(); doc.setFontSize(10); }
    doc.text(lines, 15, y, { lineHeightFactor: 1.4 });
    y += 5 * lines.length + 3;
    doc.setDrawColor(208, 219, 233);
    doc.line(15, y, 195, y);
    y += 7;
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.text(`${page} / ${pages}`, 195, 288, { align: "right" });
  }
  doc.save("faculty-evaluation-registry.pdf");
}
