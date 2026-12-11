export function parseRankingCsv(text: string) {
  const source = text.replace(/^\uFEFF/, "");
  const divider = source.startsWith('"id";') || source.startsWith('id;') ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  function endRow() {
    row.push(value);
    if (row.some(cell => cell.trim() !== "")) rows.push(row);
    row = [];
    value = "";
  }
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i+1] === '"') { value += '"'; i++; }
      else if (char === '"') quoted = false;
      else value += char;
    } else if (char === '"' && value === "") quoted = true;
    else if (char === divider) { row.push(value); value = ""; }
    else if (char === "\n") endRow();
    else if (char !== "\r") value += char;
  }
  if (quoted) throw new Error("csv_invalid");
  endRow();
  return rows;
}

export function rankingCsv(rows: (string | number | null | undefined)[][]) {
  return "\uFEFF" + rows.map(row => row.map(cell => {
    const value = String(cell ?? "");
    const safe = typeof cell !== "number" && /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"','""') + '"';
  }).join(";")).join("\r\n");
}
