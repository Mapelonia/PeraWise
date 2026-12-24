import { addDays, isoToDate, toISODate } from "./format";

// Month grid starting on Sunday. Always full weeks, so 5 or 6 rows.
export function buildMonthGrid(monthKey) {
  const [y, m] = monthKey.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const start = addDays(toISODate(first), -first.getDay());
  const last = new Date(y, m, 0);
  const total = Math.ceil((first.getDay() + last.getDate()) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const iso = addDays(start, i);
    return { iso, day: Number(iso.slice(8)), inMonth: iso.slice(0, 7) === monthKey };
  });
}

// Per-day totals from real transactions only. Net = income - expenses = the day's balance change.
export function dailyTotals(transactions, start, end) {
  const map = new Map();
  for (const t of transactions) {
    if (t.date < start || t.date > end) continue;
    const d = map.get(t.date) ?? { income: 0, expense: 0, net: 0, count: 0, recurring: false };
    d[t.type] += t.amountCents;
    d.net = d.income - d.expense;
    d.count++;
    if (t.recurringId) d.recurring = true;
    map.set(t.date, d);
  }
  return map;
}

export const EMPTY_DAY = Object.freeze({ income: 0, expense: 0, net: 0, count: 0, recurring: false });

export function monthTotals(map, monthKey) {
  let income = 0, expense = 0, count = 0;
  for (const [iso, d] of map) {
    if (iso.slice(0, 7) !== monthKey) continue;
    income += d.income; expense += d.expense; count += d.count;
  }
  return { income, expense, net: income - expense, count };
}

export const monthTitle = (key) => new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric" }).format(isoToDate(`${key}-01`));
