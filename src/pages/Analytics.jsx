import { Suspense, lazy, useMemo, useState } from "react";
import { Activity, CalendarDays, Crown, TrendingDown, TrendingUp, CalendarRange } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import StatCard from "../components/ui/StatCard";
import Card from "../components/ui/Card";
import EmptyState from "../components/ui/EmptyState";
import PeriodSelector from "../components/dashboard/PeriodSelector";
import InsightsPanel from "../components/analytics/InsightsPanel";
import FinancialSummary from "../components/analytics/FinancialSummary";
import ExportButtons from "../components/analytics/ExportButtons";
import { useBudgets } from "../context/BudgetContext";
import { useSavings } from "../context/SavingsContext";
import { useTransactions } from "../context/TransactionsContext";
import { buildAnalytics } from "../lib/analytics";
import { formatCents, toISODate } from "../lib/format";
import { ANALYTICS_PRESETS, resolvePeriod } from "../lib/periods";

// Recharts is heavy; load it only when this page renders.
const AnalyticsCharts = lazy(() => import("../components/analytics/AnalyticsCharts"));

const DASH = "—";
const signed = (c) => (c > 0 ? "+" : c < 0 ? "−" : "") + formatCents(Math.abs(c));

function ChartsFallback() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true">
      {[0, 1, 2, 3].map((i) => <div key={i} className="card h-96 animate-pulse" />)}
    </div>
  );
}

export default function Analytics() {
  const { transactions } = useTransactions();
  const { months } = useBudgets();
  const { goals } = useSavings();
  const [selection, setSelection] = useState({ preset: "current", from: "", to: "" });

  const period = useMemo(() => resolvePeriod(selection), [selection]);
  const report = useMemo(
    () => buildAnalytics({ transactions, months, goals, period, todayISO: toISODate() }),
    [transactions, months, goals, period]
  );

  const monthly = period.isMonth;
  const t = report?.totals;
  const netTone = !t || t.net === 0 ? "" : t.net > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";
  const top = report?.topCategory;

  return (
    <div className="animate-fade-up space-y-6">
      <PageHeader
        title="Analytics"
        description={period.valid ? `Insights and reports for ${period.label}.` : "Insights and reports from your financial records."}
        actions={<ExportButtons report={report} />}
      />

      <div className="flex justify-start sm:justify-end">
        <PeriodSelector value={selection} onChange={setSelection} error={period.error} presets={ANALYTICS_PRESETS} />
      </div>

      <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard title={monthly ? "Total Monthly Expenses" : "Total Expenses"} value={t ? formatCents(t.expense) : DASH} icon={TrendingDown} accent="rose"
          hint={t ? (t.expense ? `${t.count} ${t.count === 1 ? "transaction" : "transactions"} in period` : "No expenses in this period") : "Select a valid date range"} />
        <StatCard title="Average Daily Spending" value={report && report.avgDaily !== null ? formatCents(report.avgDaily) : DASH} icon={CalendarDays}
          hint={report ? (report.elapsedDays > 0 ? `Over ${report.elapsedDays} ${report.elapsedDays === 1 ? "day" : "days"} to date` : "This period hasn't started yet") : "Select a valid date range"} />
        <StatCard title="Highest Spending Category" value={top ? top.label : DASH} icon={Crown} accent="emerald" valueClassName={top ? "!text-xl" : ""}
          hint={top ? `${formatCents(top.value)} · ${Math.round(top.percent)}% of spending` : report ? "No expenses in this period" : "Select a valid date range"} />
        <StatCard title={monthly ? "Monthly Income" : "Total Income"} value={t ? formatCents(t.income) : DASH} icon={TrendingUp} accent="emerald"
          hint={t ? (t.income ? "From income transactions" : "No income in this period") : "Select a valid date range"} />
        <StatCard title={monthly ? "Monthly Net Cash Flow" : "Net Cash Flow"} value={t ? signed(t.net) : DASH} icon={Activity} accent="emerald" valueClassName={netTone}
          hint={t ? `Income ${formatCents(t.income)} − Expenses ${formatCents(t.expense)}` : "Select a valid date range"} />
      </section>

      {!report ? (
        <Card>
          <EmptyState icon={CalendarRange} title="Choose a valid date range" description={period.error ?? "Pick a start and end date to see your analytics."} className="py-16" />
        </Card>
      ) : (
        <>
          <InsightsPanel insights={report.insights} />
          <Suspense fallback={<ChartsFallback />}>
            <AnalyticsCharts report={report} />
          </Suspense>
          <FinancialSummary report={report} />
        </>
      )}
    </div>
  );
}
