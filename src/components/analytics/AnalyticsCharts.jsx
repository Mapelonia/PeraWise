import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, PieChart as PieIcon, PiggyBank, Scale, TrendingDown } from "lucide-react";
import ChartCard from "../ui/ChartCard";
import ChartTooltip from "../dashboard/ChartTooltip";
import { EXPENSE, ExpenseDonut, INCOME, Wrapper, axisProps } from "../charts/ChartParts";
import { formatCents, formatCompactCents } from "../../lib/format";

const BUDGET = "#6381b8";
const MAX_GOALS_SHOWN = 8;

function IncomeExpense({ points, daily }) {
  return (
    <Wrapper>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
          <XAxis dataKey="label" {...axisProps} interval={daily ? 2 : "preserveStartEnd"} />
          <YAxis {...axisProps} axisLine={false} width={56} tickFormatter={formatCompactCents} />
          <Tooltip cursor={{ fill: "currentColor", fillOpacity: 0.08 }} content={<ChartTooltip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="income" name="Income" fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={daily ? 12 : 36} />
          <Bar dataKey="expense" name="Expenses" fill={EXPENSE} radius={[4, 4, 0, 0]} maxBarSize={daily ? 12 : 36} />
        </BarChart>
      </ResponsiveContainer>
    </Wrapper>
  );
}

function SpendingTrend({ points, daily }) {
  return (
    <Wrapper>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
          <XAxis dataKey="label" {...axisProps} interval={daily ? 2 : "preserveStartEnd"} />
          <YAxis {...axisProps} axisLine={false} width={56} tickFormatter={formatCompactCents} />
          <Tooltip content={<ChartTooltip />} />
          <Line type="monotone" dataKey="expense" name="Spending" stroke={EXPENSE} strokeWidth={2.5} dot={daily ? false : { r: 3 }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </Wrapper>
  );
}

function SavingsTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const g = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-card-hover dark:border-navy-700 dark:bg-navy-900">
      <p className="mb-1 font-medium">{g.name}{g.completed ? " (completed)" : ""}</p>
      <p className="tabular-nums text-navy-500 dark:text-navy-300">{formatCents(g.saved)} of {formatCents(g.target)}{g.percent === null ? "" : ` · ${g.percent}%`}</p>
    </div>
  );
}

function SavingsProgress({ goals }) {
  const data = goals.slice(0, MAX_GOALS_SHOWN).map((g) => ({ ...g, label: g.name.length > 14 ? `${g.name.slice(0, 13)}…` : g.name }));
  return (
    <Wrapper>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid horizontal={false} stroke="currentColor" strokeOpacity={0.15} />
          <XAxis type="number" {...axisProps} tickFormatter={formatCompactCents} />
          <YAxis type="category" dataKey="label" {...axisProps} axisLine={false} width={96} />
          <Tooltip cursor={{ fill: "currentColor", fillOpacity: 0.08 }} content={<SavingsTooltip />} />
          <Bar dataKey="savedBar" stackId="g" name="Saved" fill={INCOME} radius={[4, 0, 0, 4]} maxBarSize={22} />
          <Bar dataKey="remainingBar" stackId="g" name="Remaining" fill="currentColor" fillOpacity={0.18} radius={[0, 4, 4, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </Wrapper>
  );
}

function BudgetActual({ rows }) {
  return (
    <Wrapper>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
          <XAxis dataKey="label" {...axisProps} interval={0} tick={{ fill: "currentColor", fontSize: 11 }} />
          <YAxis {...axisProps} axisLine={false} width={56} tickFormatter={formatCompactCents} />
          <Tooltip cursor={{ fill: "currentColor", fillOpacity: 0.08 }} content={<ChartTooltip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="budget" name="Budget" fill={BUDGET} radius={[4, 4, 0, 0]} maxBarSize={32} />
          <Bar dataKey="actual" name="Actual" fill={INCOME} radius={[4, 4, 0, 0]} maxBarSize={32}>
            {rows.map((r) => <Cell key={r.key} fill={r.over ? EXPENSE : INCOME} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Wrapper>
  );
}

// Loaded lazily from the Analytics page so Recharts stays out of the main bundle.
export default function AnalyticsCharts({ report }) {
  const { trend, budget, savings, categories, totals } = report;
  const daily = trend.granularity === "day";
  const unit = daily ? "day" : "month";
  const activeGoals = savings.goals.filter((g) => !g.completed);
  const goalsShown = activeGoals.length ? activeGoals : savings.goals;
  const hasIncomeOrExpense = totals.income > 0 || totals.expense > 0;

  return (
    <section aria-label="Charts" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChartCard
        title="Income vs Expenses"
        description={`By ${unit}${trend.truncated ? " · last 60 months" : ""}`}
        icon={BarChart3}
        emptyTitle="No income or expenses"
        emptyDescription="There is nothing to chart for this period."
      >
        {hasIncomeOrExpense ? <IncomeExpense points={trend.points} daily={daily} /> : null}
      </ChartCard>

      <ChartCard
        title="Monthly Spending Trend"
        description={daily ? "Daily spending within the month" : "Spending per month"}
        icon={TrendingDown}
        emptyTitle="No spending to chart"
        emptyDescription="There are no expenses in this period."
      >
        {totals.expense > 0 ? <SpendingTrend points={trend.points} daily={daily} /> : null}
      </ChartCard>

      <ChartCard
        title="Spending by Category"
        description={report.period.label}
        icon={PieIcon}
        emptyTitle="No expenses to show"
        emptyDescription="There are no expenses in this period."
        chartClassName=""
      >
        {categories.length ? <ExpenseDonut breakdown={{ items: categories, total: totals.expense }} /> : null}
      </ChartCard>

      <ChartCard
        title="Budget vs Actual"
        description={budget.mode === "category" ? "By category for the month · red means over the limit" : "Monthly budget and spending · red means over budget"}
        icon={Scale}
        emptyTitle="No budget to compare"
        emptyDescription={budget.mode === "category" ? "No category limits are set for this month. Add some on the Budget page." : "No monthly budgets were set in this period. Set one on the Budget page."}
      >
        {budget.rows.length ? <BudgetActual rows={budget.rows} /> : null}
      </ChartCard>

      <div className="lg:col-span-2">
        <ChartCard
          title="Savings Progress"
          description={`Saved vs target for ${activeGoals.length ? "active goals" : "completed goals"} as of today${goalsShown.length > MAX_GOALS_SHOWN ? ` · showing ${MAX_GOALS_SHOWN} of ${goalsShown.length}` : ""}`}
          icon={PiggyBank}
          emptyTitle="No savings goals"
          emptyDescription="Create a goal on the Savings Goals page to see its progress here."
          chartClassName={goalsShown.length > 4 ? "h-80" : "h-60"}
        >
          {goalsShown.length ? <SavingsProgress goals={goalsShown} /> : null}
        </ChartCard>
      </div>
    </section>
  );
}
