import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { BarChart3, PieChart as PieIcon, TrendingUp } from "lucide-react";
import ChartCard from "../ui/ChartCard";
import { EXPENSE, INCOME, Wrapper, axisProps, ExpenseDonut } from "../charts/ChartParts";
import ChartTooltip from "./ChartTooltip";
import { formatCompactCents } from "../../lib/format";

function IncomeExpenseChart({ series }) {
  return (
    <Wrapper>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
          <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
          <YAxis {...axisProps} axisLine={false} width={56} tickFormatter={formatCompactCents} />
          <Tooltip cursor={{ fill: "currentColor", fillOpacity: 0.08 }} content={<ChartTooltip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="income" name="Income" fill={INCOME} radius={[6, 6, 0, 0]} maxBarSize={36} />
          <Bar dataKey="expense" name="Expenses" fill={EXPENSE} radius={[6, 6, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </Wrapper>
  );
}

function TrendChart({ series }) {
  return (
    <Wrapper>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.15} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" />
          <YAxis {...axisProps} axisLine={false} width={56} tickFormatter={formatCompactCents} />
          <Tooltip content={<ChartTooltip />} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Line type="monotone" dataKey="net" name="Net cash flow" stroke={INCOME} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
          <Line type="monotone" dataKey="balance" name="Balance" stroke="#6381b8" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </Wrapper>
  );
}

// Loaded lazily from the Dashboard so Recharts stays out of the initial bundle.
export default function DashboardCharts({ period, range, series, breakdown }) {
  const noPeriod = !period.valid;
  const hasActivity = series?.some((r) => r.income || r.expense);
  const emptyMsg = noPeriod ? "Choose a valid date range to see this chart." : "No transactions in this period yet.";

  return (
    <section aria-label="Charts" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <ChartCard
          title="Monthly Income vs Expenses"
          description={range?.description ?? "Monthly comparison"}
          icon={BarChart3}
          emptyTitle="No data to chart yet"
          emptyDescription={emptyMsg}
        >
          {!noPeriod && hasActivity ? <IncomeExpenseChart series={series} /> : null}
        </ChartCard>
      </div>
      <ChartCard
        title="Expenses by Category"
        description={noPeriod ? "Where your money goes" : period.label}
        icon={PieIcon}
        emptyTitle="No expenses to show"
        emptyDescription={noPeriod ? emptyMsg : "No expenses in this period."}
        chartClassName=""
      >
        {!noPeriod && breakdown.total > 0 ? <ExpenseDonut breakdown={breakdown} /> : null}
      </ChartCard>
      <div className="lg:col-span-3">
        <ChartCard
          title="Monthly Financial Trend"
          description={range ? `Net cash flow and running balance · ${range.description}` : "Net cash flow and running balance"}
          icon={TrendingUp}
          emptyTitle="No trend to show yet"
          emptyDescription={emptyMsg}
        >
          {!noPeriod && hasActivity ? <TrendChart series={series} /> : null}
        </ChartCard>
      </div>
    </section>
  );
}

