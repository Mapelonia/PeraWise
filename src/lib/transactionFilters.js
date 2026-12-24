import { categoryVersion, getCategory, getPaymentMethod } from "../config/categories";
import { formatCents, toISODate } from "./format";

export const DEFAULT_FILTERS = {
  search: "",
  type: "all",
  category: "all",
  datePreset: "all",
  from: "",
  to: "",
  sort: "newest",
};

export const DATE_PRESETS = [
  { id: "all", label: "All time" },
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
  { id: "custom", label: "Custom range" },
];

export const SORT_OPTIONS = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "highest", label: "Highest amount" },
  { id: "lowest", label: "Lowest amount" },
];

// Returns [from, to] ISO strings (inclusive, either may be "") or null when the range is invalid.
export function getDateRange(filters, now = new Date()) {
  switch (filters.datePreset) {
    case "today":
      return [toISODate(now), toISODate(now)];
    case "week": {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // Monday
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      return [toISODate(start), toISODate(end)];
    }
    case "month":
      return [toISODate(new Date(now.getFullYear(), now.getMonth(), 1)), toISODate(new Date(now.getFullYear(), now.getMonth() + 1, 0))];
    case "year":
      return [`${now.getFullYear()}-01-01`, `${now.getFullYear()}-12-31`];
    case "custom":
      if (filters.from && filters.to && filters.from > filters.to) return null;
      return [filters.from, filters.to];
    default:
      return ["", ""];
  }
}

export function hasActiveFilters(filters, lockedType = null) {
  return (
    filters.search.trim() !== "" ||
    (!lockedType && filters.type !== "all") ||
    filters.category !== "all" ||
    filters.datePreset !== "all" ||
    filters.sort !== "newest"
  );
}

// The searchable text for a transaction never changes (transactions are replaced, not edited in place), so it is built once.
const haystacks = new WeakMap();
function searchText(t) {
  const cached = haystacks.get(t);
  if (cached && cached.v === categoryVersion) return cached.text;
  const h = [t.description, getCategory(t.type, t.category)?.label, getPaymentMethod(t.paymentMethod)?.label, t.type, (t.amountCents / 100).toFixed(2), formatCents(t.amountCents), t.date].join(" ").toLowerCase();
  haystacks.set(t, { v: categoryVersion, text: h });
  return h;
}

function matchesSearch(t, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return searchText(t).includes(q) || (t.amountCents / 100).toFixed(2).includes(q.replace(/[₱,\s]/g, ""));
}
export function applyFilters(transactions, filters, lockedType = null) {
  const range = getDateRange(filters);
  const type = lockedType ?? filters.type;

  const result = transactions.filter((t) => {
    if (type !== "all" && t.type !== type) return false;
    if (filters.category !== "all" && t.category !== filters.category) return false;
    if (range) {
      if (range[0] && t.date < range[0]) return false;
      if (range[1] && t.date > range[1]) return false;
    }
    return matchesSearch(t, filters.search);
  });

  const byNewest = (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt;
  const sorters = {
    newest: byNewest,
    oldest: (a, b) => -byNewest(a, b),
    highest: (a, b) => b.amountCents - a.amountCents || byNewest(a, b),
    lowest: (a, b) => a.amountCents - b.amountCents || byNewest(a, b),
  };
  return result.sort(sorters[filters.sort] ?? byNewest);
}

export function sumByType(transactions) {
  return transactions.reduce(
    (acc, t) => {
      acc[t.type] += t.amountCents;
      return acc;
    },
    { income: 0, expense: 0 }
  );
}



