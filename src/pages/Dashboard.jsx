import { Suspense, lazy, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, PiggyBank, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import StatCard from "../components/ui/StatCard";
import PeriodSelector from "../components/dashboard/PeriodSelector";
import RecentTransactions from "../components/dashboard/RecentTransactions";
import { useTransactions } from "../context/TransactionsContext";
import { useSettings } from "../context/SettingsContext";
import { useBudgets } from "../context/BudgetContext";
import { useSavings } from "../context/SavingsContext";
import SavingsGoalsPreview from "../components/dashboard/SavingsGoalsPreview";
import GoalProgress from "../components/savings/GoalProgress";
import { summarizeSavings } from "../lib/savings";
import BudgetSummaryCard from "../components/budget/BudgetSummaryCard";
import BudgetAlerts from "../components/budget/BudgetAlerts";
import { buildBudgetView, collectAlerts, formatMonthKey } from "../lib/budget";
import { expenseBreakdown, monthlySeries, summarize } from "../lib/calculations";
import { formatCents, toISODate } from "../lib/format";
import { getChartRange, resolvePeriod } from "../lib/periods";
import { DEFAULT_FILTERS, applyFilters } from "../lib/transactionFilters";

// Recharts is heavy; load it only when the dashboard renders.
const DashboardCharts = lazy(() => import("../components/dashboard/DashboardCharts"));

const today = new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(new Date());
const DASH = "—";

const signed = (cents) => (cents > 0 ? "+" : cents < 0 ? "−" : "") + formatCents(Math.abs(cents));
const entries = (n, none) => (n ? `${n} ${n === 1 ? "entry" : "entries"}` : none);

function ChartsFallback() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3" aria-busy="true">
      <div className="card h-96 animate-pulse lg:col-span-2" />
      <div className="card h-96 animate-pulse" />
    </div>
  );
}

export default function Dashboard() {
  const { transactions } = useTransactions();
  const { openingBalanceCents } = useSettings();
  const { months, currentKey } = useBudgets();
  const { goals, netWorth, savings, available } = useSavings();
  const savingsSummary = useMemo(() => summarizeSavings(goals, toISODate()), [goals]);
  const [selection, setSelection] = useState({ preset: "current", from: "", to: "" });

  const period = useMemo(() => resolvePeriod(selection), [selection]);

  const data = useMemo(() => {
    const summary = summarize(transactions, openingBalanceCents, period);
    const range = getChartRange(period);
    return {
      summary,
      range,
      series: range ? monthlySeries(transactions, openingBalanceCents, range.start, range.end) : null,
      breakdown: period.valid ? expenseBreakdown(transactions, period.start, period.end) : { items: [], total: 0 },
      recent: applyFilters(transactions, DEFAULT_FILTERS).slice(0, 5),
      incomeCount: transactions.filter((t) => t.type === "income").length,
      expenseCount: transactions.filter((t) => t.type === "expense").length,
    };
  }, [transactions, openingBalanceCents, period]);

  // Budget follows the selected month; a custom range falls back to the current month.
  const budgetKey = period.valid && period.isMonth ? period.start.slice(0, 7) : currentKey;
  const budgetView = useMemo(() => buildBudgetView(months[budgetKey] ?? null, transactions, budgetKey), [months, transactions, budgetKey]);
  const budgetAlerts = useMemo(() => collectAlerts(budgetView), [budgetView]);

  const { summary: s } = data;
  const netTone = s.periodNet === null || s.periodNet === 0 ? "" : s.periodNet > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400";
  const monthly = period.isMonth;

  return (
    <div className="space-y-6">
      <header className="flex animate-fade-up flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm text-navy-500 dark:text-navy-300">{today}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Welcome back 👋</h1>
          <p className="mt-1 text-navy-500 dark:text-navy-300">
            Here is an overview of your finances{period.valid ? ` for ${period.label}` : ""}.
          </p>
        </div>
        <PeriodSelector value={selection} onChange={setSelection} error={period.error} />
      </header>

      <section aria-label="Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="animate-fade-up sm:col-span-2" style={{ animationDelay: "60ms" }}>
          <StatCard
            featured
            className="h-full"
            title="Current Balance"
            value={netWorth < 0 ? `−${formatCents(-netWorth)}` : formatCents(netWorth)}
            icon={Wallet}
            hint={
              <>
                Net worth, including savings · Opening balance {formatCents(openingBalanceCents)} ·{" "}
                <Link to="/settings" className="font-medium text-emerald-400 underline-offset-2 hover:underline">Edit</Link>
              </>
            }
          >
            <dl className="relative mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
              <div>
                <dt className="text-xs text-navy-300">Available</dt>
                <dd className={`text-base font-semibold tabular-nums ${available < 0 ? "text-rose-300" : ""}`}>{available < 0 ? `−${formatCents(-available)}` : formatCents(available)}</dd>
              </div>
              <div>
                <dt className="text-xs text-navy-300">In savings</dt>
                <dd className="text-base font-semibold tabular-nums text-emerald-400">{formatCents(savings)}</dd>
              </div>
            </dl>
          </StatCard>        </div>
        <div className="animate-fade-up" style={{ animationDelay: "120ms" }}>
          <StatCard
            className="h-full"
            title="Total Income"
            value={formatCents(s.totalIncome)}
            hint={<>{entries(data.incomeCount, "No income yet")}{period.valid && s.periodIncome !== null ? ` · ${formatCents(s.periodIncome)} in period` : ""}</>}
            icon={TrendingUp}
            accent="emerald"
          />
        </div>
        <div className="animate-fade-up" style={{ animationDelay: "180ms" }}>
          <StatCard
            className="h-full"
            title="Total Expenses"
            value={formatCents(s.totalExpense)}
            hint={<>{entries(data.expenseCount, "No expenses yet")}{period.valid && s.periodExpense !== null ? ` · ${formatCents(s.periodExpense)} in period` : ""}</>}
            icon={TrendingDown}
            accent="rose"
          />
        </div>
        <div className="animate-fade-up" style={{ animationDelay: "240ms" }}>
          <StatCard
            className="h-full"
            title={monthly ? "Monthly Net Cash Flow" : "Net Cash Flow"}
            value={s.periodNet === null ? DASH : signed(s.periodNet)}
            valueClassName={netTone}
            hint={s.periodNet === null ? "Select a valid date range" : `Income ${formatCents(s.periodIncome)} − Expenses ${formatCents(s.periodExpense)}`}
            icon={Activity}
            accent="emerald"
          />
        </div>
        <div className="animate-fade-up" style={{ animationDelay: "300ms" }}>
          <StatCard className="h-full" title="Total Savings" value={formatCents(savingsSummary.total)} icon={PiggyBank} accent="emerald" hint={goals.length ? `${savingsSummary.active} active · ${savingsSummary.completed} completed` : "No savings goals yet"}>
            {savingsSummary.progress !== null && (
              <div className="mt-3" title={`${savingsSummary.progress}% of active goal targets`}>
                <GoalProgress status={{ barPercent: savingsSummary.barPercent, percent: savingsSummary.progress, reached: savingsSummary.progress === 100 }} label="Savings progress" />
              </div>
            )}
          </StatCard>
        </div>
        <div className="animate-fade-up sm:col-span-2" style={{ animationDelay: "360ms" }}>
          <BudgetSummaryCard
            className="h-full"
            status={budgetView.total}
            monthLabel={formatMonthKey(budgetKey)}
            action={
              <Link to="/budget" className="inline-flex rounded-lg px-1 py-0.5 text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10">
                {budgetView.total.hasLimit ? "Manage budget" : "Set a monthly budget"}
              </Link>
            }
          />
        </div>      </section>

      <BudgetAlerts alerts={budgetAlerts} limit={3} footer={budgetAlerts.length > 3 ? <Link to="/budget" className="text-sm font-medium text-emerald-600 dark:text-emerald-400">View all {budgetAlerts.length} alerts</Link> : null} />

      <div className="animate-fade-up" style={{ animationDelay: "420ms" }}>
        <Suspense fallback={<ChartsFallback />}>
          <DashboardCharts period={period} range={data.range} series={data.series} breakdown={data.breakdown} />
        </Suspense>
      </div>

      <div className="animate-fade-up" style={{ animationDelay: "480ms" }}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <RecentTransactions transactions={data.recent} />
          </div>
          <SavingsGoalsPreview goals={goals} today={toISODate()} />
        </div>
      </div>
    </div>
  );
}




