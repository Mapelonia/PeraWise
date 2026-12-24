import { EXPENSE_CATEGORIES, EXPENSE_COLORS } from "../config/categories";
import { isoToDate, toISODate } from "./format";
import { sumByType } from "./transactionFilters";

// All money values are integer centavos, so sums are exact. Every transaction is counted at most once.

export const inRange = (t, start, end) => t.date >= start && t.date <= end;

export function summarize(transactions, openingCents, period) {
  const all = sumByType(transactions);
  const inPeriod = period?.valid
    ? sumByType(transactions.filter((t) => inRange(t, period.start, period.end)))
    : null;
  return {
    totalIncome: all.income,
    totalExpense: all.expense,
    balance: openingCents + all.income - all.expense,
    periodIncome: inPeriod ? inPeriod.income : null,
    periodExpense: inPeriod ? inPeriod.expense : null,
    periodNet: inPeriod ? inPeriod.income - inPeriod.expense : null,
  };
}

// One bucket per calendar month overlapping [start, end], clipped to that range.
export function monthBuckets(start, end) {
  const s = isoToDate(start);
  const e = isoToDate(end);
  const buckets = [];
  for (let c = new Date(s.getFullYear(), s.getMonth(), 1); c <= e; c = new Date(c.getFullYear(), c.getMonth() + 1, 1)) {
    const mStart = toISODate(c);
    const mEnd = toISODate(new Date(c.getFullYear(), c.getMonth() + 1, 0));
    const bStart = mStart < start ? start : mStart;
    const bEnd = mEnd > end ? end : mEnd;
    buckets.push({ key: mStart.slice(0, 7), date: c, start: bStart, end: bEnd, partial: bStart !== mStart || bEnd !== mEnd });
  }
  return buckets;
}

// Monthly income, expenses, net cash flow and running balance (opening balance + everything up to each month's end).
export function monthlySeries(transactions, openingCents, start, end) {
  const buckets = monthBuckets(start, end);
  const rows = new Map(buckets.map((b) => [b.key, { income: 0, expense: 0 }]));
  let before = 0;

  for (const t of transactions) {
    if (t.date < start) before += t.type === "income" ? t.amountCents : -t.amountCents;
    else if (t.date <= end) {
      const row = rows.get(t.date.slice(0, 7));
      if (row) row[t.type] += t.amountCents;
    }
  }

  const sameYear = buckets.every((b) => b.date.getFullYear() === buckets[0].date.getFullYear());
  let running = openingCents + before;
  return buckets.map((b) => {
    const { income, expense } = rows.get(b.key);
    const net = income - expense;
    running += net;
    const short = new Intl.DateTimeFormat("en-PH", sameYear ? { month: "short" } : { month: "short", year: "2-digit" }).format(b.date);
    const long = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric" }).format(b.date);
    return { key: b.key, label: short, fullLabel: b.partial ? `${long} (partial)` : long, income, expense, net, balance: running };
  });
}

// Expense totals per category inside [start, end], largest first.
export function expenseBreakdown(transactions, start, end) {
  const totals = new Map();
  let total = 0;
  for (const t of transactions) {
    if (t.type !== "expense" || !inRange(t, start, end)) continue;
    totals.set(t.category, (totals.get(t.category) ?? 0) + t.amountCents);
    total += t.amountCents;
  }
  const items = [...totals].map(([id, value]) => {
    const cat = EXPENSE_CATEGORIES.find((c) => c.id === id);
    return { id, label: cat?.label ?? "Uncategorized", value, color: EXPENSE_COLORS[id] ?? "#94a3b8" };
  });
  items.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  return { items, total };
}
