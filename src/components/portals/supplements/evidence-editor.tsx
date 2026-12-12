"use client";

import { UploadCloud } from "lucide-react";
import { useState } from "react";
import { getSupplementCopy, type SupplementLocale } from "@/lib/supplements/copy";
import { facultyCopy } from "@/lib/supplements/faculty-copy";
import { evaluationUi } from "@/lib/supplements/interface-copy";
import { documentAccept, documentMaxBytes } from "@/lib/supplements/documents";
import { supplementStyles as styles } from "@/components/portals/styles";
import { Button, Field } from "./form-parts";

type Props = {
  locale: SupplementLocale;
  savedNote: string;
  attached: number;
  busy: boolean;
  onDirty: (dirty: boolean) => void;
  save: (note: string, files: File[]) => Promise<boolean>;
};

export function EvidenceEditor({ locale, savedNote, attached, busy, onDirty, save }: Props) {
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
        <button type="button" disabled={busy} className={styles.textLink} onClick={() => {
          const next = files.filter((_, position) => position !== index);
          setFiles(next); setInvalid(false); onDirty(currentNote !== savedNote || next.length > 0);
        }}>{t.removeFile}</button>
      </li>)}
    </ul>}
    {invalid && <p className={styles.error} role="alert">{c("fileError")}</p>}
    <div className={styles.row}>
      <Button primary disabled={busy || !dirty}>{c("save")}</Button>
      {dirty && <span role="status" className={styles.help}>{ui.unsaved}</span>}
    </div>
  </form>;
}
