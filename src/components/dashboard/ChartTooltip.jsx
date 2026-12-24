import { formatCents } from "../../lib/format";

export default function ChartTooltip({ active, payload, title }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-card-hover dark:border-navy-700 dark:bg-navy-900">
      <p className="mb-1 font-medium">{title ?? payload[0].payload.fullLabel}</p>
      {payload.map((p) => (
        <div key={p.dataKey ?? p.name} className="flex items-center justify-between gap-6">
          <span className="flex items-center gap-2 text-navy-500 dark:text-navy-300">
            <i className="h-2 w-2 rounded-full" style={{ background: p.color ?? p.payload?.color }} />
            {p.name}
          </span>
          <span className="font-medium tabular-nums">{formatCents(p.value)}</span>
        </div>
      ))}
    </div>
  );
}
