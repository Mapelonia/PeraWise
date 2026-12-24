import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { getCategory, getPaymentMethod } from "../config/categories";
import { formatDate } from "./format";
import { reportFileName } from "./reportCsv";
import { downloadBlob } from "./runtime";

// PDF standard fonts have no peso sign, so amounts are written as "PHP 1,234.50".
const money = (cents) => {
  const abs = Math.abs(cents);
  const n = (abs / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${cents < 0 ? "-" : ""}PHP ${n}`;
};
// Characters outside Latin-1 (emoji etc.) would render as garbage in the built-in font.
const clean = (s) => String(s ?? "").replace(/[–—]/g, "-").replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "?");

const NAVY = [18, 33, 63];
const GREEN = [16, 185, 129];

export function buildReportPdf(report, now = new Date()) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 40;
  let y = 0;

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, 78, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold").setFontSize(20).text("PeraWise Report", margin, 38);
  doc.setFont("helvetica", "normal").setFontSize(11).text(clean(report.period.label), margin, 58);
  doc.setFontSize(9).text(`Generated ${formatDate(now.toISOString().slice(0, 10))}`, pageW - margin, 58, { align: "right" });
  doc.setTextColor(30, 41, 59);
  y = 104;

  const heading = (title) => {
    const last = doc.lastAutoTable?.finalY ?? y;
    y = Math.max(y, last) + 22;
    if (y > doc.internal.pageSize.getHeight() - 90) { doc.addPage(); y = 50; }
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...NAVY).text(title, margin, y);
    y += 8;
  };
  const table = (head, body, opts = {}) => {
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      margin: { left: margin, right: margin },
      styles: { font: "helvetica", fontSize: 9, cellPadding: 5, textColor: [30, 41, 59] },
      headStyles: { fillColor: NAVY, textColor: 255 },
      alternateRowStyles: { fillColor: [244, 247, 251] },
      ...opts,
    });
    y = doc.lastAutoTable.finalY;
  };

  const { totals, budget, savings: sv } = report;
  const p = budget.performance;

  heading("Financial Summary");
  table(["Metric", "Value"], [
    ["Total Income", money(totals.income)],
    ["Total Expenses", money(totals.expense)],
    ["Net Cash Flow", money(totals.net)],
    ["Average Daily Spending", report.avgDaily === null ? "-" : `${money(report.avgDaily)} (over ${report.elapsedDays} days)`],
    ["Highest Spending Category", report.topCategory ? `${clean(report.topCategory.label)} (${money(report.topCategory.value)})` : "No expenses"],
    ["Budget Performance", p ? `${money(p.spent)} of ${money(p.limit)} used${p.percent === null ? "" : ` (${p.percent}%)`}` : "No budget set"],
    ["Savings Contributions", `${money(sv.deposits)} added, ${money(sv.withdrawals)} withdrawn (net ${money(sv.net)})`],
    ["Transactions", String(totals.count)],
  ], { columnStyles: { 0: { fontStyle: "bold", cellWidth: 170 } } });

  heading("Insights");
  table(["Insight", "Details"], report.insights.map((i) => [clean(i.title), clean(i.text)]), { columnStyles: { 0: { cellWidth: 150, fontStyle: "bold" } } });

  heading("Top Expense Categories");
  table(["Category", "Amount", "Share"],
    report.categories.length ? report.categories.map((c) => [clean(c.label), money(c.value), `${c.percent.toFixed(1)}%`]) : [["No expenses in this period", "", ""]],
    { columnStyles: { 1: { halign: "right" }, 2: { halign: "right" } }, headStyles: { fillColor: GREEN, textColor: 255 } });

  heading(report.trend.granularity === "month" ? "Monthly Breakdown" : "Daily Breakdown");
  table(["Period", "Income", "Expenses", "Net"],
    report.trend.points.map((pt) => [clean(pt.fullLabel), money(pt.income), money(pt.expense), money(pt.net)]),
    { columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } } });

  if (budget.rows.length) {
    heading(budget.mode === "category" ? "Budget vs Actual by Category" : "Budget vs Actual by Month");
    table(["Name", "Budget", "Actual", "Difference"],
      budget.rows.map((b) => [clean(b.fullLabel), money(b.budget), money(b.actual), money(b.budget - b.actual)]),
      { columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } } });
  }

  heading("Savings Goals");
  table(["Goal", "Target", "Saved", "Progress", "Target date", "Status"],
    sv.goals.length
      ? sv.goals.map((g) => [clean(g.name), money(g.target), money(g.saved), g.percent === null ? "-" : `${g.percent}%`, formatDate(g.targetDate), g.completed ? "Completed" : g.due === "overdue" ? "Overdue" : "Active"])
      : [["No savings goals", "", "", "", "", ""]],
    { columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } } });

  heading("Transactions");
  table(["Date", "Type", "Category", "Description", "Method", "Amount"],
    report.transactions.length
      ? report.transactions.map((t) => [
          formatDate(t.date), t.type === "income" ? "Income" : "Expense", clean(getCategory(t.type, t.category)?.label ?? ""), clean(t.description),
          clean(getPaymentMethod(t.paymentMethod)?.label ?? ""), `${t.type === "income" ? "+" : "-"}${money(t.amountCents)}`,
        ])
      : [["No transactions in this period", "", "", "", "", ""]],
    { columnStyles: { 5: { halign: "right" } } });

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(120, 130, 150);
    doc.text(`PeraWise  |  Page ${i} of ${pages}`, pageW / 2, doc.internal.pageSize.getHeight() - 20, { align: "center" });
  }
  return doc;
}

export function downloadReportPdf(report) {
  // Same download path as every other export (jsPDF's own save() differs between environments).
  downloadBlob(reportFileName(report, "pdf"), buildReportPdf(report).output("blob"));
}

