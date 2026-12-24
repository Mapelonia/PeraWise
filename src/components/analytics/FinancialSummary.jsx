import Card from "../ui/Card";
import { formatCents } from "../../lib/format";

function Item({ label, children, sub }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 dark:bg-navy-800/60">
      <dt className="text-xs font-medium text-navy-500 dark:text-navy-300">{label}</dt>
      <dd className="mt-1 text-lg font-bold tabular-nums">{children}</dd>
      {sub && <p className="mt-0.5 text-xs text-navy-500 dark:text-navy-300">{sub}</p>}
    </div>
  );
}

const signed = (c) => (c > 0 ? "+" : c < 0 ? "−" : "") + formatCents(Math.abs(c));

export default function FinancialSummary({ report }) {
  const { totals, budget, savings: sv, categories } = report;
  const p = budget.performance;
  const netTone = totals.net > 0 ? "text-emerald-600 dark:text-emerald-400" : totals.net < 0 ? "text-rose-600 dark:text-rose-400" : "";
  const top = categories.slice(0, 5);

  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold">{report.period.isMonth ? "Monthly" : "Period"} Financial Summary</h2>
      <p className="text-sm text-navy-500 dark:text-navy-300">{report.period.label}</p>

      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Item label="Total Income"><span className="text-emerald-600 dark:text-emerald-400">{formatCents(totals.income)}</span></Item>
        <Item label="Total Expenses"><span className="text-rose-600 dark:text-rose-400">{formatCents(totals.expense)}</span></Item>
        <Item label="Net Cash Flow"><span className={netTone}>{signed(totals.net)}</span></Item>
        <Item label="Budget Performance" sub={p ? `${formatCents(p.spent)} of ${formatCents(p.limit)} · ${p.remaining < 0 ? `${formatCents(p.overBy)} over` : `${formatCents(p.remaining)} left`}` : "No budget set for this period"}>
          {p ? (p.percent === null ? "—" : `${p.percent}% used`) : "—"}
        </Item>
        <Item label="Savings Contributions" sub={`${formatCents(sv.deposits)} added · ${formatCents(sv.withdrawals)} withdrawn`}>
          {signed(sv.net)}
        </Item>
        <Item label="Transactions" sub={report.hasData ? undefined : "None in this period"}>{totals.count}</Item>
      </dl>

      <h3 className="mt-6 text-sm font-semibold">Top Expense Categories</h3>
      {top.length === 0 ? (
        <p className="mt-2 text-sm text-navy-500 dark:text-navy-300">No expenses in this period.</p>
      ) : (
        <ol className="mt-3 space-y-3">
          {top.map((c, idx) => (
            <li key={c.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="w-4 shrink-0 text-xs text-navy-400">{idx + 1}.</span>
                  <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />
                  <span className="truncate font-medium">{c.label}</span>
                </span>
                <span className="shrink-0 tabular-nums text-navy-500 dark:text-navy-300">{formatCents(c.value)} · {c.percent.toFixed(0)}%</span>
              </div>
              <div className="ml-6 mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800">
                <div className="h-full rounded-full" style={{ width: `${c.percent}%`, background: c.color }} />
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
