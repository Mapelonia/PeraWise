import { CATEGORIES_BY_TYPE, PAYMENT_METHODS } from "../config/categories";
import { CsvError, csvText, parseCsv } from "./csv";
import { toISODate } from "./format";
import { MAX_CENTS, MAX_DESCRIPTION, isValidISODate, parseAmountToCents } from "./validation";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 10000;

export const TRANSACTIONS_CSV_HEADER = ["Date", "Type", "Category", "Description", "Payment Method", "Amount"];

export function buildTransactionsCsv(transactions) {
  const label = (type, id) => CATEGORIES_BY_TYPE[type]?.find((c) => c.id === id)?.label ?? id;
  const method = (id) => PAYMENT_METHODS.find((m) => m.id === id)?.label ?? id;
  const lines = [TRANSACTIONS_CSV_HEADER.map(csvText).join(",")];
  [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .forEach((t) => lines.push([t.date, csvText(t.type), csvText(label(t.type, t.category)), csvText(t.description), csvText(method(t.paymentMethod)), (t.amountCents / 100).toFixed(2)].join(",")));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}

const COLUMN_ALIASES = {
  date: ["date", "transaction date"],
  type: ["type", "transaction type"],
  category: ["category"],
  description: ["description", "note", "notes", "memo", "details"],
  method: ["payment method", "method", "payment"],
  amount: ["amount", "amount (php)", "value"],
};
const norm = (s) => String(s ?? "").replace(/^\uFEFF/, "").trim().toLowerCase().replace(/\s+/g, " ");
const clean = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
// Undo our own export's formula guard: "'=1+1" -> "=1+1"
const unguard = (s) => (/^'[=+\-@\t\r]/.test(s) ? s.slice(1) : s);

function findColumns(header) {
  const cols = {};
  header.forEach((h, i) => {
    const n = norm(h);
    for (const [key, names] of Object.entries(COLUMN_ALIASES)) if (names.includes(n) && cols[key] === undefined) cols[key] = i;
  });
  return cols;
}

function parseDate(raw) {
  const s = raw.trim().replace(/\//g, "-");
  return isValidISODate(s) ? s : null;
}

const findByLabelOrId = (list, value) => {
  const v = norm(value);
  return list.find((c) => c.id === value.trim() || norm(c.label) === v);
};

const keyOf = (d) => `${d.date}|${d.type}|${d.amountCents}|${d.category}|${d.description.toLowerCase()}`;

/**
 * Reads a transactions CSV and checks every row. Nothing is saved here.
 * Returns { rows, summary } where each row is { line, status: "new" | "duplicate" | "error", data, warnings, error }.
 */
export function parseTransactionsCsv(text, { existing = [], defaultMethod = "" } = {}) {
  let table;
  try {
    table = parseCsv(text, { maxRows: MAX_IMPORT_ROWS + 1 });
  } catch (e) {
    if (e instanceof CsvError) throw e;
    throw new CsvError("This file could not be read as CSV.");
  }
  if (table.length === 0) throw new CsvError("The file is empty.");
  const cols = findColumns(table[0]);
  if (cols.date === undefined || cols.amount === undefined) {
    throw new CsvError('The first row must be a header with at least "Date" and "Amount" columns. Export your transactions first to see the expected format.');
  }
  const body = table.slice(1);
  if (body.length === 0) throw new CsvError("The file has a header but no transactions.");
  if (body.length > MAX_IMPORT_ROWS) throw new CsvError(`This file has more than ${MAX_IMPORT_ROWS.toLocaleString()} transactions. Split it into smaller files.`);

  const fallbackMethod = PAYMENT_METHODS.some((m) => m.id === defaultMethod) ? defaultMethod : "cash";
  const seen = new Map();
  for (const t of existing) seen.set(keyOf(t), (seen.get(keyOf(t)) ?? 0) + 1);

  const cell = (r, key) => (cols[key] === undefined ? "" : r[cols[key]] ?? "");
  const rows = body.map((r, idx) => {
    const line = idx + 2; // 1 = header
    const warnings = [];
    const fail = (error) => ({ line, status: "error", error, warnings });

    const date = parseDate(cell(r, "date"));
    if (!date) return fail(cell(r, "date").trim() ? `"${clean(cell(r, "date")).slice(0, 20)}" is not a valid date. Use YYYY-MM-DD.` : "Date is missing.");

    let rawAmount = clean(cell(r, "amount")).replace(/[₱,\s]|^PHP/gi, "").replace("−", "-");
    if (!rawAmount) return fail("Amount is missing.");
    const negative = rawAmount.startsWith("-");
    if (negative) rawAmount = rawAmount.slice(1);
    const cents = parseAmountToCents(rawAmount);
    if (cents === null) return fail(`"${clean(cell(r, "amount")).slice(0, 20)}" is not a valid amount (use numbers with up to 2 decimals).`);
    if (cents <= 0) return fail("Amount must be greater than zero.");
    if (cents > MAX_CENTS) return fail("Amount is too large.");

    let type = norm(cell(r, "type"));
    if (type === "") type = negative ? "expense" : "income";
    else if (type !== "income" && type !== "expense") return fail(`Type must be "income" or "expense" (found "${clean(type).slice(0, 15)}").`);
    else if (negative) return fail("Amount must be positive when a Type is given.");

    const catRaw = clean(unguard(cell(r, "category")));
    let category = catRaw ? findByLabelOrId(CATEGORIES_BY_TYPE[type], catRaw)?.id : undefined;
    if (!category) {
      category = type === "income" ? "other-income" : "others";
      warnings.push(catRaw ? `Category "${catRaw.slice(0, 25)}" was not found, so it was set to ${type === "income" ? "Other Income" : "Others"}.` : `No category, so it was set to ${type === "income" ? "Other Income" : "Others"}.`);
    }

    const methRaw = clean(unguard(cell(r, "method")));
    let paymentMethod = methRaw ? findByLabelOrId(PAYMENT_METHODS, methRaw)?.id : undefined;
    if (!paymentMethod) {
      paymentMethod = fallbackMethod;
      warnings.push(methRaw ? `Payment method "${methRaw.slice(0, 25)}" was not found, so Cash/default was used.` : "No payment method, so the default was used.");
    }

    let description = clean(unguard(cell(r, "description")));
    if (description.length > MAX_DESCRIPTION) {
      description = description.slice(0, MAX_DESCRIPTION);
      warnings.push(`Description was shortened to ${MAX_DESCRIPTION} characters.`);
    }

    const data = { date, type, amountCents: cents, category, description, paymentMethod };
    const k = keyOf(data);
    const left = seen.get(k) ?? 0;
    if (left > 0) { seen.set(k, left - 1); return { line, status: "duplicate", data, warnings }; }
    return { line, status: "new", data, warnings };
  });

  const count = (s) => rows.filter((r) => r.status === s).length;
  return {
    rows,
    summary: {
      total: rows.length,
      newCount: count("new"),
      duplicates: count("duplicate"),
      errors: count("error"),
      warnings: rows.filter((r) => r.warnings.length && r.status === "new").length,
    },
  };
}

export const transactionsCsvFileName = (now = new Date()) => `perawise-transactions-${toISODate(now)}.csv`;
