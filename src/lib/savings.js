import { formatCents, isoToDate, toISODate } from "./format";
import { sumByType } from "./transactionFilters";
import { MAX_CENTS, isValidISODate, parseAmountToCents } from "./validation";

// Savings are transfers between "available" money and goals. They never touch the transaction list,
// so they are never income or expenses and net worth is unchanged by saving or withdrawing.
// A goal's current savings is always derived from its entries (deposits/initial minus withdrawals).

export const MAX_NAME = 60;
export const MAX_DESCRIPTION = 200;
export const GOAL_SUGGESTIONS = ["Emergency Fund", "Laptop Fund", "Travel Fund", "Personal Savings"];

export const goalCurrent = (goal) =>
  goal.entries.reduce((sum, e) => sum + (e.type === "withdrawal" ? -e.cents : e.cents), 0);

export function daysBetween(fromISO, toISO) {
  return Math.round((isoToDate(toISO) - isoToDate(fromISO)) / 86_400_000);
}

export function goalStatus(goal, todayISO = toISODate()) {
  const current = goalCurrent(goal);
  const target = goal.targetCents;
  const days = daysBetween(todayISO, goal.targetDate);
  return {
    current,
    target,
    remaining: Math.max(0, target - current),
    overBy: Math.max(0, current - target),
    // floored so 99.9% is never shown as 100%; null instead of dividing by a zero target
    percent: target > 0 ? Math.floor((current * 100) / target) : null,
    barPercent: target > 0 ? Math.min(100, (current / target) * 100) : 0,
    reached: target > 0 && current >= target,
    days,
    due: goal.completed ? "completed" : days < 0 ? "overdue" : days === 0 ? "today" : "upcoming",
  };
}

export function describeDue(status) {
  if (status.due === "completed") return "Completed";
  if (status.due === "today") return "Due today";
  const n = Math.abs(status.days);
  const unit = n === 1 ? "day" : "days";
  return status.due === "overdue" ? `Overdue by ${n} ${unit}` : `${n} ${unit} left`;
}

export function summarizeSavings(goals, todayISO) {
  let total = 0, activeCurrent = 0, activeTarget = 0, active = 0, completed = 0;
  for (const g of goals) {
    const s = goalStatus(g, todayISO);
    total += s.current;
    if (g.completed) completed++;
    else {
      active++;
      activeCurrent += Math.min(s.current, s.target); // over-saving one goal must not hide another
      activeTarget += s.target;
    }
  }
  return {
    total,
    active,
    completed,
    activeTarget,
    activeCurrent,
    progress: activeTarget > 0 ? Math.floor((activeCurrent * 100) / activeTarget) : null,
    barPercent: activeTarget > 0 ? Math.min(100, (activeCurrent / activeTarget) * 100) : 0,
  };
}

// netWorth = opening + income - expenses (unchanged by savings); available = netWorth - money held in goals.
export function financialPosition(transactions, openingCents, goals) {
  const t = sumByType(transactions);
  const netWorth = openingCents + t.income - t.expense;
  const savings = goals.reduce((sum, g) => sum + goalCurrent(g), 0);
  return { netWorth, savings, available: netWorth - savings };
}

const moneyError = (raw, { allowZero = false } = {}) => {
  const cents = parseAmountToCents(raw);
  if (cents === null) return { error: "Use numbers only, with up to 2 decimal places." };
  if (cents === 0 && !allowZero) return { error: "Amount must be greater than zero." };
  if (cents > MAX_CENTS) return { error: "Amount is too large." };
  return { cents };
};

// Returns { errors, data }.
export function validateGoalInput(values, { isEdit = false, originalDate = null, availableCents = Infinity, todayISO = toISODate() } = {}) {
  const errors = {};
  const name = String(values.name ?? "").trim();
  if (!name) errors.name = "Give your goal a name.";
  else if (name.length > MAX_NAME) errors.name = `Keep the name under ${MAX_NAME} characters.`;

  let targetCents = null;
  const rawTarget = String(values.target ?? "").trim();
  if (!rawTarget) errors.target = "Enter a target amount.";
  else {
    const r = moneyError(rawTarget);
    if (r.error) errors.target = r.error;
    else targetCents = r.cents;
  }

  if (!values.targetDate) errors.targetDate = "Select a target date.";
  else if (!isValidISODate(values.targetDate)) errors.targetDate = "Enter a valid date.";
  else if (values.targetDate < todayISO && !(isEdit && values.targetDate === originalDate))
    errors.targetDate = "The target date can't be in the past.";

  let initialCents = 0;
  if (!isEdit) {
    const rawInitial = String(values.initial ?? "").trim();
    if (rawInitial) {
      const r = moneyError(rawInitial, { allowZero: true });
      if (r.error) errors.initial = r.error;
      else {
        initialCents = r.cents;
        if (targetCents !== null && initialCents > targetCents) errors.initial = "Initial savings can't be more than the target.";
        else if (initialCents > availableCents)
          errors.initial = `You only have ${formatCents(Math.max(0, availableCents))} available. Add income or update your opening balance first.`;
      }
    }
  }

  const description = String(values.description ?? "").trim();
  if (description.length > MAX_DESCRIPTION) errors.description = `Keep it under ${MAX_DESCRIPTION} characters.`;

  return { errors, data: { name, targetCents, targetDate: values.targetDate, description, initialCents } };
}

// mode: "deposit" (limited by available money) or "withdrawal" (limited by the goal's savings).
export function validateEntryInput(values, { mode, maxCents, todayISO = toISODate() }) {
  const errors = {};
  let cents = null;
  const raw = String(values.amount ?? "").trim();
  if (!raw) errors.amount = "Enter an amount.";
  else {
    const r = moneyError(raw);
    if (r.error) errors.amount = r.error;
    else if (r.cents > maxCents) {
      errors.amount =
        mode === "deposit"
          ? `You only have ${formatCents(Math.max(0, maxCents))} available. Add income or update your opening balance first.`
          : `This goal only has ${formatCents(Math.max(0, maxCents))} saved.`;
    } else cents = r.cents;
  }
  if (!values.date) errors.date = "Select a date.";
  else if (!isValidISODate(values.date)) errors.date = "Enter a valid date.";
  else if (values.date > todayISO) errors.date = "The date can't be in the future.";
  const note = String(values.note ?? "").trim();
  if (note.length > 100) errors.note = "Keep the note under 100 characters.";
  return { errors, data: { cents, date: values.date, note } };
}
