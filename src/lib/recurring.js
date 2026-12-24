import { CATEGORIES_BY_TYPE, PAYMENT_METHODS } from "../config/categories";
import { addDays, isoToDate, toISODate } from "./format";
import { MAX_CENTS, isValidISODate, parseAmountToCents } from "./validation";

// Recurring rules are schedules, not transactions. A rule only becomes real transactions when an occurrence
// is due (date <= today). Until then it never touches balances, budgets, analytics or totals.
//
// Occurrence k is always computed from the start date (not from the previous occurrence), so a monthly rule
// starting on the 31st runs Jan 31, Feb 28, Mar 31 ... instead of drifting to the 28th.

export const FREQUENCIES = [
  { id: "daily", label: "Daily" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
];
export const MAX_NAME = 60;
const GENERATION_CAP = 1000;
const SCAN_CAP = 20000;

const daysInMonth = (y, m0) => new Date(y, m0 + 1, 0).getDate();

export function occurrenceDate(rule, k) {
  const [y, m, d] = rule.startDate.split("-").map(Number);
  switch (rule.frequency) {
    case "daily": return addDays(rule.startDate, k);
    case "weekly": return addDays(rule.startDate, 7 * k);
    case "monthly": {
      const t = new Date(y, m - 1 + k, 1);
      return toISODate(new Date(t.getFullYear(), t.getMonth(), Math.min(d, daysInMonth(t.getFullYear(), t.getMonth()))));
    }
    case "yearly": return toISODate(new Date(y + k, m - 1, Math.min(d, daysInMonth(y + k, m - 1))));
    default: return rule.startDate;
  }
}

function startIndex(rule, after) {
  if (!after) return 0;
  const a = isoToDate(after), s = isoToDate(rule.startDate);
  if (a < s) return 0;
  const days = Math.round((a - s) / 86_400_000);
  const months = (a.getFullYear() - s.getFullYear()) * 12 + a.getMonth() - s.getMonth();
  const est = { daily: days, weekly: Math.floor(days / 7), monthly: months, yearly: a.getFullYear() - s.getFullYear() }[rule.frequency] ?? 0;
  return Math.max(0, est - 1);
}

// Occurrence dates strictly after `after` (or from the start when null) up to and including `through`, never past endDate.
export function listOccurrences(rule, after, through, cap = GENERATION_CAP) {
  const out = [];
  const limit = rule.endDate && rule.endDate < through ? rule.endDate : through;
  for (let k = startIndex(rule, after), n = 0; n < SCAN_CAP; k++, n++) {
    const d = occurrenceDate(rule, k);
    if (d > limit) break;
    if (after && d <= after) continue;
    out.push(d);
    if (out.length >= cap) break;
  }
  return out;
}

export const nextOccurrence = (rule, after) => listOccurrences(rule, after, "2100-12-31", 1)[0] ?? null;

// Last occurrence strictly before `dateISO` (or on it when inclusive). null when there is none.
export function latestOccurrence(rule, dateISO, inclusive = false) {
  const through = inclusive ? dateISO : addDays(dateISO, -1);
  const all = listOccurrences(rule, null, through, SCAN_CAP);
  return all.length ? all[all.length - 1] : null;
}

// Occurrences that are due now and not yet recorded, for all active rules.
export function planGeneration(rules, todayISO) {
  const items = [];
  const pointers = {};
  for (const rule of rules) {
    if (rule.status !== "active") continue;
    const dates = listOccurrences(rule, rule.lastGeneratedDate, todayISO);
    if (!dates.length) continue;
    for (const date of dates) {
      items.push({
        type: rule.type, amountCents: rule.amountCents, category: rule.category, paymentMethod: rule.paymentMethod,
        description: rule.name, date, recurringId: rule.id, occurrenceDate: date,
      });
    }
    pointers[rule.id] = dates[dates.length - 1];
  }
  return { items, pointers };
}

// Future occurrences (after today) within `days`, soonest first. These are only previews.
export function upcomingOccurrences(rules, todayISO, days = 60, limit = 50) {
  const through = addDays(todayISO, days);
  const out = [];
  for (const rule of rules) {
    if (rule.status !== "active") continue;
    for (const date of listOccurrences(rule, todayISO, through, 400)) out.push({ rule, date });
  }
  out.sort((a, b) => a.date.localeCompare(b.date) || a.rule.name.localeCompare(b.rule.name));
  return out.slice(0, limit);
}

export function scheduledOnDate(rules, dateISO, todayISO) {
  if (dateISO <= todayISO) return []; // today and earlier are already recorded transactions
  return rules.filter((r) => r.status === "active" && listOccurrences(r, addDays(dateISO, -1), dateISO, 1)[0] === dateISO);
}

export function ruleState(rule, todayISO) {
  if (rule.status === "paused") return "paused";
  return nextOccurrence(rule, todayISO) ? "active" : "ended";
}

const ordinal = (n) => {
  const v = n % 100;
  return `${n}${["th", "st", "nd", "rd"][(v - 20) % 10] || ["th", "st", "nd", "rd"][v] || "th"}`;
};

export function describeSchedule(rule) {
  const [, m, d] = rule.startDate.split("-").map(Number);
  const start = isoToDate(rule.startDate);
  switch (rule.frequency) {
    case "daily": return "Every day";
    case "weekly": return `Every week on ${new Intl.DateTimeFormat("en-PH", { weekday: "long" }).format(start)}`;
    case "monthly": return `Every month on the ${ordinal(d)}${d > 28 ? " (or the last day)" : ""}`;
    case "yearly": return `Every year on ${new Intl.DateTimeFormat("en-PH", { month: "long", day: "numeric" }).format(start)}`;
    default: return "";
  }
}

export function validateRuleInput(values, { isEdit = false, originalStart = null, todayISO = toISODate() } = {}) {
  const errors = {};
  const name = String(values.name ?? "").trim();
  if (!name) errors.name = "Give this recurring transaction a name.";
  else if (name.length > MAX_NAME) errors.name = `Keep the name under ${MAX_NAME} characters.`;

  if (values.type !== "income" && values.type !== "expense") errors.type = "Choose income or expense.";

  const raw = String(values.amount ?? "").trim();
  const cents = parseAmountToCents(raw);
  if (!raw) errors.amount = "Enter an amount.";
  else if (cents === null) errors.amount = "Use numbers only, with up to 2 decimal places.";
  else if (cents <= 0) errors.amount = "Amount must be greater than zero.";
  else if (cents > MAX_CENTS) errors.amount = "Amount is too large.";

  if (!values.category) errors.category = "Select a category.";
  else if (!CATEGORIES_BY_TYPE[values.type]?.some((c) => c.id === values.category)) errors.category = "Select a category that matches the type.";

  if (!values.paymentMethod) errors.paymentMethod = "Select a payment method.";
  else if (!PAYMENT_METHODS.some((m) => m.id === values.paymentMethod)) errors.paymentMethod = "Select a valid payment method.";

  if (!FREQUENCIES.some((f) => f.id === values.frequency)) errors.frequency = "Choose how often it repeats.";

  if (!values.startDate) errors.startDate = "Select a start date.";
  else if (!isValidISODate(values.startDate)) errors.startDate = "Enter a valid date.";
  else if (values.startDate < todayISO && !(isEdit && values.startDate === originalStart)) errors.startDate = "The start date can't be in the past.";

  if (values.endDate) {
    if (!isValidISODate(values.endDate)) errors.endDate = "Enter a valid date.";
    else if (values.startDate && values.endDate < values.startDate) errors.endDate = "The end date must be on or after the start date.";
  }

  return {
    errors,
    data: {
      name, type: values.type, amountCents: cents, category: values.category, paymentMethod: values.paymentMethod,
      frequency: values.frequency, startDate: values.startDate, endDate: values.endDate || null,
    },
  };
}


// Map of date -> rules scheduled for that date (future dates only, active rules only). Preview data, not transactions.
export function scheduledInRange(rules, todayISO, start, end) {
  const map = new Map();
  const after = addDays(start, -1) > todayISO ? addDays(start, -1) : todayISO;
  for (const rule of rules) {
    if (rule.status !== "active") continue;
    for (const date of listOccurrences(rule, after, end, 400)) {
      if (!map.has(date)) map.set(date, []);
      map.get(date).push(rule);
    }
  }
  return map;
}
