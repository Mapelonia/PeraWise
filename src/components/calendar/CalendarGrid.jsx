import { Repeat } from "lucide-react";
import { EMPTY_DAY } from "../../lib/calendar";
import { formatCompactCents, formatCents, formatDate } from "../../lib/format";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function describe(iso, d, scheduled) {
  const parts = [formatDate(iso, { weekday: "long", month: "long", day: "numeric", year: "numeric" })];
  if (d.count) parts.push(`${d.count} ${d.count === 1 ? "transaction" : "transactions"}, income ${formatCents(d.income)}, expenses ${formatCents(d.expense)}, net ${formatCents(d.net)}`);
  else parts.push("no transactions");
  if (scheduled) parts.push(`${scheduled} scheduled`);
  return parts.join(", ");
}

function Day({ cell, data, scheduled, selected, isToday, onSelect }) {
  const d = data ?? EMPTY_DAY;
  const net = d.net;
  return (
    <button
      type="button"
      onClick={() => onSelect(cell.iso)}
      aria-pressed={selected}
      aria-current={isToday ? "date" : undefined}
      aria-label={describe(cell.iso, d, scheduled)}
      className={`group relative flex min-h-[3.75rem] flex-col items-stretch rounded-xl border p-1.5 text-left transition-all duration-150 sm:min-h-[4.5rem] lg:min-h-[6.5rem] lg:p-2 ${
        selected
          ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/30 dark:bg-emerald-500/10"
          : "border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-navy-700 dark:hover:bg-navy-800/50"
      } ${cell.inMonth ? "" : "opacity-40"}`}
    >
      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${isToday ? "bg-emerald-500 text-white" : ""}`}>{cell.day}</span>

      {/* Desktop: daily income, expenses and net */}
      {d.count > 0 && (
        <span className="mt-1 hidden flex-col gap-0.5 text-[11px] font-medium leading-tight tabular-nums lg:flex">
          {d.income > 0 && <span className="text-emerald-600 dark:text-emerald-400">+{formatCompactCents(d.income)}</span>}
          {d.expense > 0 && <span className="text-rose-600 dark:text-rose-400">−{formatCompactCents(d.expense)}</span>}
          <span className={`border-t border-slate-200/70 pt-0.5 dark:border-navy-700 ${net > 0 ? "text-emerald-700 dark:text-emerald-300" : net < 0 ? "text-rose-700 dark:text-rose-300" : "text-navy-500"}`}>
            = {net < 0 ? "−" : ""}{formatCompactCents(Math.abs(net))}
          </span>
        </span>
      )}

      {/* Indicators */}
      <span className="mt-auto flex items-center gap-1 pt-1" aria-hidden="true">
        {d.income > 0 && <i className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
        {d.expense > 0 && <i className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
        {d.recurring && <Repeat className="h-3 w-3 text-navy-400" />}
        {scheduled > 0 && <i className="h-1.5 w-1.5 rounded-full border border-navy-400 dark:border-navy-300" title="Scheduled" />}
      </span>
    </button>
  );
}

export default function CalendarGrid({ cells, totals, scheduled, selected, today, onSelect }) {
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-xs font-medium text-navy-500 dark:text-navy-300" aria-hidden="true">
        {WEEKDAYS.map((w) => <div key={w} className="py-1">{w}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell) => (
          <Day key={cell.iso} cell={cell} data={totals.get(cell.iso)} scheduled={scheduled.get(cell.iso)?.length ?? 0}
            selected={cell.iso === selected} isToday={cell.iso === today} onSelect={onSelect} />
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-navy-500 dark:text-navy-300" aria-label="Legend">
        <li className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-emerald-500" />Income</li>
        <li className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-rose-500" />Expense</li>
        <li className="flex items-center gap-1.5"><Repeat className="h-3 w-3" aria-hidden="true" />Recorded from a schedule</li>
        <li className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full border border-navy-400" />Scheduled (not yet recorded)</li>
      </ul>
    </div>
  );
}
