export function evidenceToken(path:string) {
  return path.split("/").at(-1) ?? "";
}

export function documentReturnNote(target: string, comment: string) {
  return target ? `[[evidence:${target}]]\n${comment.trim()}` : comment.trim();
}

export function parseDocumentReturn(note: string | null) {
  const value = note ?? "";
  const match = value.match(/^\[\[evidence:([\d.]+):([a-z\d._-]+)\]\]\r?\n([\s\S]*)$/i);
  return match ? {criterion:match[1],file:match[2],comment:match[3]} : {criterion:"",file:"",comment:value};
}
