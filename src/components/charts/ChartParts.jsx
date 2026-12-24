import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import ChartTooltip from "../dashboard/ChartTooltip";
import { formatCents } from "../../lib/format";

export const INCOME = "#10b981";
export const EXPENSE = "#fb7185";
export const axisProps = {
  stroke: "currentColor",
  strokeOpacity: 0.25,
  tick: { fill: "currentColor", fontSize: 12 },
  tickLine: false,
};

export function Wrapper({ children }) {
  return <div className="h-full text-navy-400 dark:text-navy-300">{children}</div>;
}

export function ExpenseDonut({ breakdown }) {
  const { items, total } = breakdown;
  return (
    <div>
      <div className="relative h-52">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={items} dataKey="value" nameKey="label" innerRadius={62} outerRadius={92} paddingAngle={items.length > 1 ? 2 : 0} stroke="none">
              {items.map((i) => <Cell key={i.id} fill={i.color} />)}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-navy-400 dark:text-navy-300">Total</span>
          <span className="text-base font-bold tabular-nums">{formatCents(total)}</span>
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: i.color }} />
              <span className="truncate">{i.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-navy-500 dark:text-navy-300">
              {formatCents(i.value)} · {((i.value / total) * 100).toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
