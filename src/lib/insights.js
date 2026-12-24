import { EXPENSE_CATEGORIES } from "../config/categories";
import { formatCents, formatDate } from "./format";

// Rule-based insights. Each rule fires only when the underlying records support it; nothing is guessed.

const label = (id) => EXPENSE_CATEGORIES.find((c) => c.id === id)?.label ?? "Uncategorized";
const pctChange = (cur, prev) => Math.round(((cur - prev) * 100) / prev);
const SAME = 5; // changes smaller than ±5% are described as "about the same"
const ORDER = { danger: 0, warning: 1, positive: 2, neutral: 3 };

export function generateInsights(r) {
  const out = [];
  const add = (id, tone, title, text) => out.push({ id, tone, title, text });
  const { totals, comparison: cmp } = r;

  if (!r.hasData) {
    add("no-data", "neutral", "No transactions in this period", `There are no income or expense records for ${r.period.label}, so spending insights aren't available yet.`);
  }

  // Highest expense category
  if (r.topCategory) {
    const share = Math.round((r.topCategory.value * 100) / totals.expense);
    add("top-category", "neutral", "Highest expense category", `${r.topCategory.label} is your biggest expense: ${formatCents(r.topCategory.value)}, ${share}% of your ${formatCents(totals.expense)} total spending.`);
  }

  // Spending and income vs the comparison period
  if (cmp) {
    const prev = cmp.totals;
    if (totals.expense > 0 || prev.expense > 0) {
      if (prev.expense === 0) {
        add("spend-change", "neutral", "Spending comparison unavailable", `No spending was recorded in ${cmp.label}, so there is nothing to compare with.`);
      } else {
        const ch = pctChange(totals.expense, prev.expense);
        const detail = `${formatCents(totals.expense)} now compared with ${formatCents(prev.expense)} in ${cmp.label}.`;
        if (ch >= SAME) add("spend-change", "warning", `Spending is up ${ch}%`, detail);
        else if (ch <= -SAME) add("spend-change", "positive", `Spending is down ${-ch}%`, detail);
        else add("spend-change", "neutral", "Spending is about the same", detail);

        let best = null;
        for (const [id, cur] of Object.entries(totals.byCategory)) {
          const diff = cur - (prev.byCategory[id] ?? 0);
          if (diff > 0 && (!best || diff > best.diff)) best = { id, diff, before: prev.byCategory[id] ?? 0 };
        }
        if (best) {
          const how = best.before > 0 ? `up ${pctChange(best.before + best.diff, best.before)}%` : "new compared with the earlier period";
          add("category-mover", "warning", "Biggest increase by category", `${label(best.id)} spending rose by ${formatCents(best.diff)} (${how}).`);
        }
      }
    }
    if (prev.income > 0 || totals.income > 0) {
      if (prev.income > 0) {
        const ch = pctChange(totals.income, prev.income);
        const detail = `${formatCents(totals.income)} now compared with ${formatCents(prev.income)} in ${cmp.label}.`;
        if (ch >= SAME) add("income-change", "positive", `Income is up ${ch}%`, detail);
        else if (ch <= -SAME) add("income-change", "warning", `Income is down ${-ch}%`, detail);
        else add("income-change", "neutral", "Income is about the same", detail);
      }
    }
  }

  // Net cash flow
  if (totals.income > 0 || totals.expense > 0) {
    if (totals.net < 0) add("net", "danger", "Spending is higher than income", `Expenses are ${formatCents(-totals.net)} more than income in this period.`);
    else if (totals.net > 0 && totals.income > 0) add("net", "positive", "You kept part of your income", `You kept ${formatCents(totals.net)}, which is ${Math.floor((totals.net * 100) / totals.income)}% of your income.`);
  }

  // Month-over-month trends
  const pts = r.trend.granularity === "month" ? r.trend.points : [];
  if (pts.length >= 3) {
    const [a, b, c] = pts.slice(-3);
    if (a.expense < b.expense && b.expense < c.expense) add("expense-trend", "warning", "Spending is rising", `Your spending increased in each of the last 3 months (${a.label}, ${b.label}, ${c.label}).`);
    else if (a.expense > b.expense && b.expense > c.expense) add("expense-trend", "positive", "Spending is falling", `Your spending decreased in each of the last 3 months (${a.label}, ${b.label}, ${c.label}).`);
    if (a.income < b.income && b.income < c.income) add("income-trend", "positive", "Income is rising", `Your income increased in each of the last 3 months.`);
    else if (a.income > b.income && b.income > c.income) add("income-trend", "warning", "Income is falling", `Your income decreased in each of the last 3 months.`);
  }
  if (pts.filter((p) => p.expense > 0).length >= 2) {
    const top = pts.reduce((m, p) => (p.expense > m.expense ? p : m));
    add("peak-month", "neutral", "Highest spending month", `${top.fullLabel} had the most spending at ${formatCents(top.expense)}.`);
  }

  // Budget utilization
  const perf = r.budget.performance;
  if (!perf) {
    add("budget-none", "neutral", "No budget for this period", `No monthly budget was set for ${r.period.label}. Set one on the Budget page to track utilization.`);
  } else {
    const where = r.budget.mode === "category" || perf.months === 1 ? "your monthly budget" : `your budgets across ${perf.months} months`;
    if (perf.level === "over") add("budget-use", "danger", "Over budget", `You spent ${formatCents(perf.spent)} against ${where} of ${formatCents(perf.limit)}, which is ${formatCents(perf.overBy)} over.`);
    else {
      const tone = perf.level === "ok" ? "positive" : perf.level === "warning" ? "warning" : "danger";
      add("budget-use", tone, `${perf.percent ?? 0}% of budget used`, `You have used ${formatCents(perf.spent)} of ${where} of ${formatCents(perf.limit)}. ${formatCents(perf.remaining)} remains.`);
    }
    if (r.budget.mode === "category") {
      const over = r.budget.rows.filter((x) => x.over);
      if (over.length) add("budget-categories", "danger", "Categories over their limit", over.slice(0, 3).map((x) => `${x.label} (${formatCents(x.actual - x.budget)} over)`).join(", ") + (over.length > 3 ? ` and ${over.length - 3} more` : "") + ".");
    } else if (perf.overMonths > 0) {
      add("budget-months", "warning", "Months over budget", `You went over budget in ${perf.overMonths} of ${perf.months} months with a budget.`);
    }
  }

  // Savings
  const sv = r.savings;
  const active = sv.goals.filter((g) => !g.completed);
  if (sv.goals.length === 0) {
    add("savings-none", "neutral", "No savings goals yet", "Create a goal on the Savings Goals page to track your progress here.");
  } else {
    if (active.length) {
      const next = active[0]; // soonest target date
      const base = `${next.name} is ${next.percent ?? 0}% funded (${formatCents(next.saved)} of ${formatCents(next.target)}), target date ${formatDate(next.targetDate)}.`;
      if (next.due === "overdue") add("savings-progress", "warning", "A savings goal is past its date", `${base} It is ${Math.abs(next.days)} ${Math.abs(next.days) === 1 ? "day" : "days"} overdue.`);
      else add("savings-progress", next.saved >= next.target ? "positive" : "neutral", "Savings progress", base);
    }
    if (sv.net !== 0) add("savings-activity", sv.net > 0 ? "positive" : "neutral", "Savings activity", `${sv.net > 0 ? "You moved" : "You took out"} ${formatCents(Math.abs(sv.net))} ${sv.net > 0 ? "into" : "from"} savings goals in this period.`);
    else if (r.hasData) add("savings-activity", "neutral", "No savings activity", "You didn't add to or withdraw from any savings goal in this period.");
  }

  return out.sort((x, y) => ORDER[x.tone] - ORDER[y.tone]);
}
