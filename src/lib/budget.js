import { EXPENSE_CATEGORIES } from "../config/categories";
import { formatCents, isoToDate } from "./format";

// Budget maths. Everything is integer centavos; spending always comes from real expense transactions.

// Defaults 70 / 90. Users can change them in Settings; SettingsContext applies the saved values at startup.
export const DEFAULT_THRESHOLDS = Object.freeze({ warning: 70, danger: 90 });
const thresholds = { ...DEFAULT_THRESHOLDS };
export function configureThresholds(warning, danger) {
  thresholds.warning = warning;
  thresholds.danger = danger;
}

export const monthKeyOf = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
export const isMonthKey = (k) => typeof k === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(k);

export function shiftMonthKey(key, n) {
  const [y, m] = key.split("-").map(Number);
  return monthKeyOf(new Date(y, m - 1 + n, 1));
}

export function formatMonthKey(key) {
  return new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric" }).format(isoToDate(`${key}-01`));
}

/**
 * level: none (no limit) | ok (<70%) | warning (70% to <90%) | danger (90% up to the limit) | over (spent > limit)
 * percent is null when there is no usable limit (no division by zero).
 */
export function budgetStatus(limitCents, spentCents) {
  const spent = Math.max(0, spentCents || 0);
  if (limitCents === null || limitCents === undefined) {
    return { hasLimit: false, limit: null, spent, remaining: null, overBy: 0, percent: null, level: "none" };
  }
  const remaining = limitCents - spent;
  const overBy = Math.max(0, spent - limitCents);
  if (limitCents <= 0) {
    return { hasLimit: true, limit: limitCents, spent, remaining, overBy, percent: null, level: spent > 0 ? "over" : "ok" };
  }
  let level = "ok";
  if (spent > limitCents) level = "over";
  else if (spent * 100 >= limitCents * thresholds.danger) level = "danger";
  else if (spent * 100 >= limitCents * thresholds.warning) level = "warning";
  // floor, so 69.9% is never shown as 70%
  return { hasLimit: true, limit: limitCents, spent, remaining, overBy, percent: Math.floor((spent * 100) / limitCents), level };
}

export function monthExpenses(transactions, monthKey) {
  const byCategory = {};
  let total = 0;
  for (const t of transactions) {
    if (t.type !== "expense" || t.date.slice(0, 7) !== monthKey) continue;
    total += t.amountCents;
    byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amountCents;
  }
  return { total, byCategory };
}

export function buildBudgetView(record, transactions, monthKey) {
  const { total: spentTotal, byCategory } = monthExpenses(transactions, monthKey);
  const limits = record?.categories ?? {};
  const categories = EXPENSE_CATEGORIES.map((c) => ({
    id: c.id,
    label: c.label,
    icon: c.icon,
    status: budgetStatus(limits[c.id] ?? null, byCategory[c.id] ?? 0),
  }));
  const allocated = Object.values(limits).reduce((a, b) => a + b, 0);
  const totalLimit = record?.totalCents ?? null;
  return {
    hasRecord: Boolean(record),
    carriedFrom: record?.carriedFrom ?? null,
    spentTotal,
    total: budgetStatus(totalLimit, spentTotal),
    categories,
    allocated,
    unallocated: totalLimit === null ? null : totalLimit - allocated,
  };
}

const SEVERITY = { over: 3, danger: 2, warning: 1 };

export function collectAlerts(view) {
  const alerts = [];
  const add = (id, name, s) => {
    if (!SEVERITY[s.level]) return;
    const pct = s.percent === null ? "" : ` ${s.percent}%`;
    let message;
    if (s.level === "over") message = `over budget by ${formatCents(s.overBy)} (${formatCents(s.spent)} of ${formatCents(s.limit)}).`;
    else if (s.level === "danger") message = `has used${pct} of its budget. ${s.remaining > 0 ? `Only ${formatCents(s.remaining)} left.` : "Nothing is left."}`;
    else message = `has used${pct} of its budget. ${formatCents(s.remaining)} left.`;
    alerts.push({ id, name, level: s.level, message });
  };
  add("total", "Monthly budget", view.total);
  view.categories.forEach((c) => add(c.id, c.label, c.status));
  return alerts.sort((a, b) => SEVERITY[b.level] - SEVERITY[a.level]);
}

// Newest month before `key` that has saved budget data, or null.
export function latestBudgetBefore(months, key) {
  const keys = Object.keys(months)
    .filter((k) => k < key && (months[k].totalCents !== null || Object.keys(months[k].categories).length))
    .sort();
  return keys.length ? keys[keys.length - 1] : null;
}

// Starts a new tracking period: copies the latest earlier budget into `key` once. Earlier months are untouched.
export function rollover(months, key) {
  if (months[key]) return months;
  const from = latestBudgetBefore(months, key);
  if (!from) return months;
  const src = months[from];
  return {
    ...months,
    [key]: { totalCents: src.totalCents, categories: { ...src.categories }, carriedFrom: from, updatedAt: Date.now() },
  };
}

export function budgetHistory(months, transactions) {
  return Object.keys(months)
    .sort()
    .reverse()
    .map((key) => {
      const spent = monthExpenses(transactions, key).total;
      return { key, status: budgetStatus(months[key].totalCents, spent), carriedFrom: months[key].carriedFrom };
    });
}

