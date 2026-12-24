import { EXPENSE_CATEGORIES } from "../config/categories";
import { expenseBreakdown, monthBuckets, monthlySeries } from "./calculations";
import { budgetStatus, formatMonthKey, monthExpenses } from "./budget";
import { addDays, formatDate, isoToDate, toISODate } from "./format";
import { MAX_CHART_MONTHS } from "./periods";
import { daysBetween, goalStatus, summarizeSavings } from "./savings";
import { generateInsights } from "./insights";

// Everything here is computed from real records (transactions, budgets, savings goals). Money is integer centavos.

const within = (d, s, e) => d >= s && d <= e;
export const daysInclusive = (start, end) => (end < start ? 0 : daysBetween(start, end) + 1);

function totalsFor(transactions, start, end) {
  let income = 0, expense = 0, count = 0;
  const byCategory = {};
  for (const t of transactions) {
    if (!within(t.date, start, end)) continue;
    count++;
    if (t.type === "income") income += t.amountCents;
    else {
      expense += t.amountCents;
      byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amountCents;
    }
  }
  return { income, expense, net: income - expense, count, byCategory };
}

// Like-for-like comparison: months compare against the previous month (same number of days so far),
// other ranges compare against the immediately preceding range of equal length.
export function comparisonPeriod(period, elapsedDays) {
  if (elapsedDays <= 0) return null;
  if (period.isMonth) {
    const d = isoToDate(period.start);
    const start = toISODate(new Date(d.getFullYear(), d.getMonth() - 1, 1));
    const monthEnd = toISODate(new Date(d.getFullYear(), d.getMonth(), 0));
    const len = daysBetween(start, monthEnd) + 1;
    const n = Math.min(elapsedDays, len);
    const name = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric" }).format(isoToDate(start));
    return { start, end: addDays(start, n - 1), label: n < len ? `${name} (first ${n} ${n === 1 ? "day" : "days"})` : name };
  }
  const start = addDays(period.start, -elapsedDays);
  const end = addDays(period.start, -1);
  return { start, end, label: `${formatDate(start)} – ${formatDate(end)}` };
}

function dailySeries(transactions, start, end) {
  const points = new Map();
  for (let d = start; d <= end; d = addDays(d, 1)) {
    points.set(d, { key: d, label: String(Number(d.slice(8))), fullLabel: formatDate(d, { weekday: "short", month: "short", day: "numeric", year: "numeric" }), income: 0, expense: 0 });
  }
  for (const t of transactions) {
    const p = points.get(t.date);
    if (p) p[t.type] += t.amountCents;
  }
  return [...points.values()].map((p) => ({ ...p, net: p.income - p.expense }));
}

// Monthly points when the period spans 2+ months; daily points inside a single month.
export function trendSeries(transactions, start, end) {
  const months = monthBuckets(start, end);
  if (months.length >= 2) {
    const from = months.length > MAX_CHART_MONTHS ? months[months.length - MAX_CHART_MONTHS].start : start;
    const points = monthlySeries(transactions, 0, from, end).map(({ key, label, fullLabel, income, expense, net }) => ({ key, label, fullLabel, income, expense, net }));
    return { granularity: "month", points, truncated: months.length > MAX_CHART_MONTHS };
  }
  return { granularity: "day", points: dailySeries(transactions, start, end), truncated: false };
}

function monthKeysBetween(start, end) {
  const keys = monthBuckets(start, end).map((b) => b.key);
  return keys.slice(-MAX_CHART_MONTHS);
}

// Budget vs actual. One month => per category (limits only). Several months => per month (months with a total budget).
export function budgetComparison(months, transactions, start, end) {
  const keys = monthKeysBetween(start, end);
  const withBudget = keys.filter((k) => months[k]?.totalCents != null);
  let performance = null;
  if (withBudget.length) {
    const limit = withBudget.reduce((s, k) => s + months[k].totalCents, 0);
    const spent = withBudget.reduce((s, k) => s + monthExpenses(transactions, k).total, 0);
    performance = { ...budgetStatus(limit, spent), months: withBudget.length, overMonths: withBudget.filter((k) => monthExpenses(transactions, k).total > months[k].totalCents).length };
  }

  if (keys.length === 1) {
    const key = keys[0];
    const rec = months[key];
    const spent = monthExpenses(transactions, key).byCategory;
    const rows = EXPENSE_CATEGORIES.filter((c) => rec?.categories?.[c.id]).map((c) => {
      const budget = rec.categories[c.id];
      const actual = spent[c.id] ?? 0;
      return { key: c.id, label: c.label, fullLabel: c.label, budget, actual, over: actual > budget };
    });
    return { mode: "category", monthKey: key, rows, performance, monthsInPeriod: 1 };
  }
  const rows = withBudget.map((k) => {
    const budget = months[k].totalCents;
    const actual = monthExpenses(transactions, k).total;
    const d = isoToDate(`${k}-01`);
    return { key: k, label: new Intl.DateTimeFormat("en-PH", { month: "short", year: "2-digit" }).format(d), fullLabel: formatMonthKey(k), budget, actual, over: actual > budget };
  });
  return { mode: "month", rows, performance, monthsInPeriod: keys.length };
}

export function savingsAnalytics(goals, start, end, todayISO) {
  let deposits = 0, withdrawals = 0;
  for (const g of goals) {
    for (const e of g.entries) {
      if (!within(e.date, start, end)) continue;
      if (e.type === "withdrawal") withdrawals += e.cents;
      else deposits += e.cents;
    }
  }
  const items = goals
    .map((g) => {
      const s = goalStatus(g, todayISO);
      return { id: g.id, name: g.name, completed: g.completed, targetDate: g.targetDate, saved: s.current, target: s.target, percent: s.percent, due: s.due, days: s.days, savedBar: Math.min(s.current, s.target), remainingBar: s.remaining };
    })
    .sort((a, b) => Number(a.completed) - Number(b.completed) || a.targetDate.localeCompare(b.targetDate));
  return { deposits, withdrawals, net: deposits - withdrawals, goals: items, summary: summarizeSavings(goals, todayISO) };
}

export function buildAnalytics({ transactions, months, goals, period, todayISO = toISODate() }) {
  if (!period?.valid) return null;
  const { start, end } = period;
  const effEnd = end < todayISO ? end : todayISO;
  const elapsedDays = daysInclusive(start, effEnd);

  const totals = totalsFor(transactions, start, end);
  const toDate = elapsedDays > 0 ? totalsFor(transactions, start, effEnd) : null;
  const breakdown = expenseBreakdown(transactions, start, end);
  const categories = breakdown.items.map((i) => ({ ...i, percent: breakdown.total ? (i.value * 100) / breakdown.total : 0 }));

  const cmpPeriod = comparisonPeriod(period, elapsedDays);
  const comparison = cmpPeriod ? { ...cmpPeriod, totals: totalsFor(transactions, cmpPeriod.start, cmpPeriod.end) } : null;

  const report = {
    period,
    todayISO,
    elapsedDays,
    totals,
    avgDaily: toDate ? Math.round(toDate.expense / elapsedDays) : null,
    categories,
    topCategory: categories[0] ?? null,
    comparison,
    trend: trendSeries(transactions, start, end),
    budget: budgetComparison(months, transactions, start, end),
    savings: savingsAnalytics(goals, start, end, todayISO),
    transactions: transactions
      .filter((t) => within(t.date, start, end))
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt),
    hasData: totals.count > 0,
  };
  report.insights = generateInsights(report);
  return report;
}

