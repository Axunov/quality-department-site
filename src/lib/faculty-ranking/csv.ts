export function parseRankingCsvRecords(text: string) {
  const source = text.replace(/^\uFEFF/, "");
  const divider = source.startsWith('"id";') || source.startsWith('id;') ? ';' : ',';
  const rows: { values: string[]; line: number }[] = [];
  let line = 1;
  let recordLine = 1;
  let row: string[] = [];
  let value = "";
  let quoted = false;
  function endRow() {
    row.push(value);
    if (row.some(cell => cell.trim() !== "")) rows.push({ values: row, line: recordLine });
    row = [];
    value = "";
  }
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i+1] === '"') { value += '"'; i++; }
      else if (char === '"') quoted = false;
      else { value += char; if (char === "\n") line++; }
    } else if (char === '"' && value === "") quoted = true;
    else if (char === divider) { row.push(value); value = ""; }
    else if (char === "\n") { endRow(); recordLine = ++line; }
    else if (char !== "\r") value += char;
  }
  if (quoted) throw new Error(String(recordLine));
  endRow();
  return rows;
}

export function parseRankingCsv(text: string) {
  try { return parseRankingCsvRecords(text).map(record => record.values); }
  catch { throw new Error("csv_invalid"); }
}

export function rankingCsv(rows: (string | number | null | undefined)[][]) {
  return "\uFEFF" + rows.map(row => row.map(cell => {
    const value = String(cell ?? "");
    const safe = typeof cell !== "number" && /^[\s]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"','""') + '"';
  }).join(";")).join("\r\n");
}
