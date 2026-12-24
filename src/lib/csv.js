// Small, dependency-free CSV reader/writer. Handles quotes, escaped quotes, line breaks inside quotes, BOM, and , ; tab delimiters.

export class CsvError extends Error {}

export function parseCsv(input, { maxRows = 20000 } = {}) {
  let text = String(input ?? "");
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];

  const rows = [];
  let row = [], cell = "", quoted = false, i = 0;
  const endCell = () => { row.push(cell); cell = ""; };
  const endRow = () => {
    endCell();
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    row = [];
    if (rows.length > maxRows) throw new CsvError(`This file has more than ${maxRows.toLocaleString()} rows. Split it into smaller files.`);
  };

  while (i < text.length) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) endCell();
    else if (ch === "\n") endRow();
    else if (ch === "\r") { if (text[i + 1] === "\n") i++; endRow(); }
    else cell += ch;
    i++;
  }
  if (quoted) throw new CsvError("The file has an unclosed quotation mark, so it looks damaged.");
  if (cell !== "" || row.length) endRow();
  return rows;
}

// Quote text cells and neutralize spreadsheet formulas (=, +, -, @) so opening the file can't run them.
export const csvText = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
