export function normalizeDoi(input:string) {
  return input.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i,"").toLowerCase();
}

export function validDoi(value:string) {
  return /^10\.\d{4,9}\/[\p{L}\p{N}._;()/:+\-]+$/u.test(value) && value.length<=200;
}

export function normalizeIssn(input:string) {
  return input.trim().replace(/[-\s]/g,"").toUpperCase();
}

export function validIssn(value:string) {
  if(!/^\d{7}[\dX]$/.test(value))return false;
  return Array.from(value).reduce((sum,digit,index)=>sum+(digit==="X"?10:Number(digit))*(8-index),0)%11===0;
}

export function hasDoi(notes: readonly string[], doi: string) {
  return notes.some(note=>Array.from(note.matchAll(/\b10\.\d{4,9}\/[\p{L}\p{N}._;()/:+\-]+/giu))
    .some(match=>normalizeDoi(match[0].replace(/[.;]+$/,""))===doi));
}
