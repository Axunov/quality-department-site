"use client";

import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Download, FileText, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { detectEvidenceFile } from "@/lib/supplements/documents";
import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import { evaluationUi } from "@/lib/supplements/interface-copy";

type Content = { kind: "pdf"; document: PDFDocumentProxy } | { kind: "image"; url: string } | { kind: "docx"; paragraphs:string[] };
type Props = {
  file: string;
  title: string;
  locale: SupplementLocale;
  getUrl: (file: string, download?: boolean) => Promise<string>;
  onClose: () => void;
};

export function DocumentPreview({ file, title, locale, getUrl, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const id = useId();
  const accreditation = useTranslations("AccreditationUpgrade");
  const t = evaluationUi[locale];
  const [content, setContent] = useState<Content | null>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);

  useEffect(() => { dialog.current?.showModal(); }, []);

  useEffect(() => {
    const controller = new AbortController();
    let task: PDFDocumentLoadingTask | undefined;
    let objectUrl: string | undefined;
    const timeout = window.setTimeout(() => {
      controller.abort();
      void task?.destroy().catch(() => {});
      setFailed(true);
    }, 20000);

    async function load() {
      const signed = await getUrl(file);
      const response = await fetch(signed, { signal: controller.signal, cache: "no-store", referrerPolicy: "no-referrer" });
      if (!response.ok) throw new Error("document");
      const blob = await response.blob();
      if (/\.docx$/i.test(file)) {
        const { readDocxParagraphs } = await import("@/lib/supplements/docx-preview");
        const paragraphs = await readDocxParagraphs(blob);
        if (!controller.signal.aborted) setContent({kind:"docx",paragraphs});
        return;
      }
      const format = await detectEvidenceFile(blob);
      if (!format) throw new Error("document");
      if (controller.signal.aborted) return;
      if (format.extension === "pdf") {
        const pdf = await import("pdfjs-dist");
        if (controller.signal.aborted) return;
        const bytes = await blob.arrayBuffer();
        if (controller.signal.aborted) return;
        const assets = "/document-preview-engine/";
        pdf.GlobalWorkerOptions.workerSrc = assets + "pdf.worker.mjs";
        task = pdf.getDocument({
          data: new Uint8Array(bytes), cMapUrl: assets + "cmaps/", cMapPacked: true,
          standardFontDataUrl: assets + "standard_fonts/", wasmUrl: assets + "wasm/",
          iccUrl: assets + "iccs/", enableXfa: false,
        });
        const document = await task.promise;
        if (!controller.signal.aborted) setContent({ kind: "pdf", document });
      } else {
        objectUrl = URL.createObjectURL(new Blob([blob], { type: format.mime }));
        setContent({ kind: "image", url: objectUrl });
      }
    }
    void load().catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
      void task?.destroy().catch(() => {});
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, getUrl]);

  useEffect(() => {
    if (content?.kind !== "pdf") return;
    let active = true;
    let render: RenderTask | undefined;
    void content.document.getPage(page).then(documentPage => {
      const target = canvas.current;
      if (!active || !target) return;
      const native = documentPage.getViewport({ scale: 1 });
      const viewport = documentPage.getViewport({ scale: 1500 / Math.max(native.width, native.height) });
      target.width = Math.max(1, Math.ceil(viewport.width));
      target.height = Math.max(1, Math.ceil(viewport.height));
      render = documentPage.render({ canvas: target, viewport, background: "#ffffff" });
      return render.promise;
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; render?.cancel(); };
  }, [content, page]);

  async function download() {
    setDownloadFailed(false);
    try {
      const link = document.createElement("a");
      link.href = await getUrl(file, true);
      link.rel = "noopener noreferrer";
      link.click();
    } catch {
      setDownloadFailed(true);
    }
  }

  return <dialog ref={dialog} aria-labelledby={id} onClose={onClose}
    className="fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[min(58rem,calc(100%-1.5rem))] max-w-none rounded-2xl border border-border bg-[var(--surface)] p-0 text-[var(--foreground)] shadow-2xl backdrop:bg-black/65">
    <div className="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-2 border-b border-border bg-[var(--surface)] p-3 sm:p-4">
      <div className="min-w-0 flex-1">
        <h2 id={id} className="flex items-center gap-2 text-base font-bold"><FileText size={18} aria-hidden />{t.preview}</h2>
        <p className="mt-1 break-words text-sm text-[var(--muted)]">{title}</p>
      </div>
      <button type="button" className="evaluation-primary" onClick={() => void download()}><Download size={17} aria-hidden />{t.download}</button>
      <button type="button" className="evaluation-button" aria-label={t.close} autoFocus onClick={() => dialog.current?.close()}><X size={17} aria-hidden /></button>
      {content?.kind === "pdf" && !failed && <div className="flex w-full items-center justify-center gap-3 pt-2">
        <button type="button" className="evaluation-button" aria-label={t.previous} disabled={page <= 1} onClick={() => setPage(page-1)}><ChevronLeft size={17} aria-hidden /></button>
        <span role="status" className="text-sm tabular-nums">{t.page} {page} / {content.document.numPages}</span>
        <button type="button" className="evaluation-button" aria-label={t.next} disabled={page >= content.document.numPages} onClick={() => setPage(page+1)}><ChevronRight size={17} aria-hidden /></button>
      </div>}
    </div>
    <div className="grid min-h-32 justify-items-center gap-3 bg-[var(--surface-soft)] p-3 sm:p-5">
      {downloadFailed && <p role="alert">{getSupplementCopy(locale)("invalid_file")}</p>}
      {failed ? <p role="alert">{t.previewError}</p> : content?.kind === "pdf" ?
        <canvas ref={canvas} role="img" aria-label={`${title} · ${t.page} ${page}`} className="h-auto max-w-full bg-white" /> :
        content?.kind === "image" ?
          // Validated JPEG/PNG object URLs never point to a third-party page.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={content.url} alt={title} className="h-auto max-w-full" onError={() => setFailed(true)} /> :
          content?.kind === "docx" ? <div className="w-full max-w-3xl space-y-3 rounded-xl bg-card p-4 text-sm leading-7">
            <p className="text-muted-foreground">{accreditation("textPreview")}</p>
            {content.paragraphs.map((text,index)=><p className="whitespace-pre-wrap wrap-anywhere" key={index}>{text}</p>)}
          </div> : <p role="status">{getSupplementCopy(locale)("loading")}</p>}
    </div>
  </dialog>;
}
