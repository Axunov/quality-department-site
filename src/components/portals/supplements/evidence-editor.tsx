"use client";

import { useTranslations } from "next-intl";
import { UploadCloud } from "lucide-react";
import { useId, useRef, useState } from "react";
import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { evaluationUi } from "@/lib/supplements/interface-copy";
import { documentAccept, documentMaxBytes } from "@/lib/supplements/documents";
import { PublicationAssistant } from "./PublicationAssistant";
import { Button, Field } from "./form-parts";

type Props = {
  locale: SupplementLocale;
  savedNote: string;
  publicationNotes?: readonly string[];
  attached: number;
  busy: boolean;
  onDirty: (dirty: boolean) => void;
  save: (note: string, files: File[]) => Promise<boolean>;
};

function EvidenceEditor({ locale, savedNote, publicationNotes, attached, busy, onDirty, save }: Props) {
  const upgrade=useTranslations("FacultyUpgrade");
  const [tooLong,setTooLong]=useState(false);
  const c = getSupplementCopy(locale);
  const t = facultyCopy[locale];
  const ui = evaluationUi[locale];
  const [note, setNote] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [invalid, setInvalid] = useState(false);
  const limit = 5 - attached;
  const currentNote = note ?? savedNote;
  const dirty = currentNote !== savedNote || files.length > 0;

  function stage(selected: File[]) {
    const next = [...files, ...selected];
    if (next.length > limit || next.some(file => !file.size || file.size > documentMaxBytes)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setFiles(next);
    onDirty(currentNote !== savedNote || next.length > 0);
  }

  return <form className="grid gap-3 border-t border-border pt-3" onSubmit={event => {
    event.preventDefault();
    void save(currentNote, files).then(saved => {
      if (saved) { setNote(null); setFiles([]); setInvalid(false); onDirty(false); }
    });
  }}>
    <Field label={t.evidence}>
      <textarea value={currentNote} onChange={event => { setNote(event.target.value); onDirty(event.target.value !== savedNote || files.length > 0); }}
        maxLength={3000} disabled={busy} />
    </Field>
    {publicationNotes && <fieldset disabled={busy}>
      <PublicationAssistant notes={[...publicationNotes,currentNote]} onInsert={citation=>{
        const next=[currentNote.trim(),citation].filter(Boolean).join("\n\n");
        if(next.length>3000){setTooLong(true);return;}
        setTooLong(false);
        setNote(next);onDirty(true);
      }}/>
    </fieldset>}
    {limit > 0 && <div className="rounded-xl border border-dashed border-border bg-[var(--surface)] p-3 focus-within:ring-2 focus-within:ring-[var(--primary-light)]"
      onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!busy) stage(Array.from(event.dataTransfer.files)); }}>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <UploadCloud size={18} aria-hidden />{ui.drop}
        <input type="file" accept={documentAccept} className="sr-only" multiple disabled={busy}
          onChange={event => { stage(Array.from(event.target.files ?? [])); event.target.value=""; }} />
      </label>
      <p className="mt-1 text-sm text-[var(--muted)]">{t.formats}</p>
    </div>}
    {files.length > 0 && <ul className="grid gap-1 text-sm">
      {files.map((file,index) => <li key={index} className="flex flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
        <span className="min-w-0">{file.name}</span>
        <button type="button" disabled={busy} className="evaluation-text-link" onClick={() => {
          const next = files.filter((_, position) => position !== index);
          setFiles(next); setInvalid(false); onDirty(currentNote !== savedNote || next.length > 0);
        }}>{t.removeFile}</button>
      </li>)}
    </ul>}
    {tooLong && <p className="ranking-error" role="alert">{upgrade("noteLimit")}</p>}
    {invalid && <p className="ranking-error" role="alert">{c("fileError")}</p>}
    <div className="ranking-row">
      <Button primary disabled={busy || !dirty}>{c("save")}</Button>
      {dirty && <span role="status" className="portal-muted">{ui.unsaved}</span>}
    </div>
  </form>;
}


export function EvidenceUploaderModal(props: Props) {
  const t=useTranslations("FacultyUpgrade");
  const dialog=useRef<HTMLDialogElement>(null);
  const heading=useId();
  const [open,setOpen]=useState(false);
  const [dirty,setDirty]=useState(false);
  function close() {
    if(props.busy || (dirty&&!window.confirm(t("unsavedClose"))))return;
    dialog.current?.close();
  }
  return <>
    <Button disabled={props.busy} onClick={()=>{setOpen(true);dialog.current?.showModal();}}>{t("editEvidence")}</Button>
    <dialog ref={dialog} className="quick-search bg-card p-4 text-foreground sm:p-5" aria-labelledby={heading}
      onClose={()=>{setOpen(false);setDirty(false);props.onDirty(false);}}
      onCancel={event=>{event.preventDefault();close();}}
      onKeyDown={event=>{if(event.key==="Escape"){event.preventDefault();event.stopPropagation();close();}}}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 id={heading} className="font-bold">{t("editEvidence")}</h3>
        <Button disabled={props.busy} onClick={close}>{t("close")}</Button>
      </div>
      {open && <EvidenceEditor {...props} onDirty={value=>{setDirty(value);props.onDirty(value);}} />}
    </dialog>
  </>;
}
