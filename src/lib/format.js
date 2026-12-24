import { DEFAULT_CURRENCY } from "../config/app";

// Display formatting only. Takes an amount in major units (e.g. pesos).
// Intl.NumberFormat is expensive to create, so one instance is reused per currency.
const formatters = new Map();
export function formatCurrency(amount = 0, currency = DEFAULT_CURRENCY) {
  const key = `${currency.locale}|${currency.code}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat(currency.locale, { style: "currency", currency: currency.code });
    formatters.set(key, f);
  }
  return f.format(amount);
}
// Transactions store integer centavos; this converts for display.
export const formatCents = (cents = 0) => formatCurrency(cents / 100);

// Parses "YYYY-MM-DD" as a local date (avoids the UTC shift of new Date("YYYY-MM-DD")).
export function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(iso, opts = { month: "short", day: "numeric", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-PH", opts).format(parseISODate(iso));
}

export function toISODate(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function formatDateTime(ms) {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));
}

export const isoToDate = parseISODate;

const compactFormatter = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", notation: "compact", maximumFractionDigits: 1 });
export function formatCompactCents(cents = 0) {
  return compactFormatter.format(cents / 100);
}

export function addDays(iso, n) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}
