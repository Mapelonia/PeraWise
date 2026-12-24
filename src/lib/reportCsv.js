import { getCategory, getPaymentMethod } from "../config/categories";
import { csvText } from "./csv";
import { toISODate } from "./format";
import { downloadText } from "./runtime";

const num = (cents) => (cents / 100).toFixed(2);
// Text cells use the shared helper: quoted, with spreadsheet formulas neutralized. Numbers are written raw.
const text = csvText;
const row = (...cells) => cells.join(",");

export function reportFileName(report, ext) {
  return `perawise-report-${report.period.start}_to_${report.period.end}.${ext}`;
}

export function buildReportCsv(report, now = new Date()) {
  const { totals, budget, savings: sv } = report;
  const L = [];
  const section = (title, header) => { if (L.length) L.push(""); L.push(row(text(title))); if (header) L.push(row(...header.map(text))); };

  L.push(row(text("PeraWise Report")));
  L.push(row(text("Period"), text(report.period.label)));
  L.push(row(text("From"), report.period.start));
  L.push(row(text("To"), report.period.end));
  L.push(row(text("Generated"), `${toISODate(now)} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`));
  L.push(row(text("Currency"), text("PHP")));

  section("Summary", ["Metric", "Value", "Note"]);
  L.push(row(text("Total Income"), num(totals.income), text("")));
  L.push(row(text("Total Expenses"), num(totals.expense), text("")));
  L.push(row(text("Net Cash Flow"), num(totals.net), text("")));
  L.push(row(text("Average Daily Spending"), report.avgDaily === null ? text("") : num(report.avgDaily), text(report.avgDaily === null ? "Period has not started" : `Over ${report.elapsedDays} days to date`)));
  L.push(row(text("Highest Spending Category"), report.topCategory ? num(report.topCategory.value) : text(""), text(report.topCategory ? report.topCategory.label : "No expenses")));
  L.push(row(text("Savings Added"), num(sv.deposits), text("")));
  L.push(row(text("Savings Withdrawn"), num(sv.withdrawals), text("")));
  L.push(row(text("Net Savings Contributions"), num(sv.net), text("")));
  L.push(row(text("Transactions"), totals.count, text("")));

  section("Budget Performance", ["Metric", "Value"]);
  if (budget.performance) {
    const p = budget.performance;
    L.push(row(text("Budget"), num(p.limit)));
    L.push(row(text("Spent"), num(p.spent)));
    L.push(row(text(p.remaining < 0 ? "Over by" : "Remaining"), num(Math.abs(p.remaining))));
    L.push(row(text("Used (%)"), p.percent === null ? text("") : p.percent));
    L.push(row(text("Months with a budget"), p.months));
  } else L.push(row(text("No budget set for this period"), text("")));

  section("Top Expense Categories", ["Category", "Amount", "Share (%)"]);
  if (report.categories.length) report.categories.forEach((c) => L.push(row(text(c.label), num(c.value), c.percent.toFixed(1))));
  else L.push(row(text("No expenses in this period"), text(""), text("")));

  section(report.trend.granularity === "month" ? "Monthly Breakdown" : "Daily Breakdown", ["Period", "Income", "Expenses", "Net"]);
  report.trend.points.forEach((p) => L.push(row(text(p.fullLabel), num(p.income), num(p.expense), num(p.net))));

  if (budget.rows.length) {
    section(budget.mode === "category" ? "Budget vs Actual by Category" : "Budget vs Actual by Month", ["Name", "Budget", "Actual", "Difference"]);
    budget.rows.forEach((b) => L.push(row(text(b.fullLabel), num(b.budget), num(b.actual), num(b.budget - b.actual))));
  }

  section("Savings Goals", ["Goal", "Target", "Saved", "Progress (%)", "Target Date", "Status"]);
  if (sv.goals.length) sv.goals.forEach((g) => L.push(row(text(g.name), num(g.target), num(g.saved), g.percent ?? text(""), g.targetDate, text(g.completed ? "Completed" : g.due === "overdue" ? "Overdue" : "Active"))));
  else L.push(row(text("No savings goals"), text(""), text(""), text(""), text(""), text("")));

  section("Insights", ["Insight", "Details"]);
  report.insights.forEach((i) => L.push(row(text(i.title), text(i.text))));

  section("Transactions", ["Date", "Type", "Category", "Description", "Payment Method", "Amount"]);
  report.transactions.forEach((t) =>
    L.push(row(t.date, text(t.type), text(getCategory(t.type, t.category)?.label ?? t.category), text(t.description), text(getPaymentMethod(t.paymentMethod)?.label ?? t.paymentMethod), num(t.amountCents)))
  );
  if (!report.transactions.length) L.push(row(text("No transactions in this period"), "", "", "", "", ""));

  return "\uFEFF" + L.join("\r\n") + "\r\n"; // BOM so Excel reads UTF-8
}

export function downloadReportCsv(report) {
  downloadText(reportFileName(report, "csv"), buildReportCsv(report), "text/csv;charset=utf-8");
}
