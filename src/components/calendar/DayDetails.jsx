import { CalendarClock, CalendarX2, Plus } from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import EmptyState from "../ui/EmptyState";
import TransactionRow, { CategoryIcon } from "../transactions/TransactionRow";
import { formatCents, formatDate } from "../../lib/format";

const signed = (c) => (c > 0 ? "+" : c < 0 ? "−" : "") + formatCents(Math.abs(c));

function Stat({ label, value, tone = "" }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-navy-800/60">
      <dt className="text-xs text-navy-500 dark:text-navy-300">{label}</dt>
      <dd className={`mt-0.5 text-sm font-bold tabular-nums sm:text-base ${tone}`}>{value}</dd>
    </div>
  );
}

export default function DayDetails({ date, isToday, data, transactions, scheduled, onAdd, onOpen, onEdit, onDelete }) {
  const net = data.net;
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5 pb-3">
        <div>
          <h2 className="text-base font-semibold">{formatDate(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</h2>
          <p className="text-sm text-navy-500 dark:text-navy-300">{isToday ? "Today · " : ""}{transactions.length} {transactions.length === 1 ? "transaction" : "transactions"}</p>
        </div>
        <Button size="sm" icon={Plus} onClick={() => onAdd(date)}>Add transaction</Button>
      </div>

      <dl className="grid grid-cols-3 gap-2 px-5 pb-4">
        <Stat label="Income" value={formatCents(data.income)} tone="text-emerald-600 dark:text-emerald-400" />
        <Stat label="Expenses" value={formatCents(data.expense)} tone="text-rose-600 dark:text-rose-400" />
        <Stat label="Balance change" value={signed(net)} tone={net > 0 ? "text-emerald-600 dark:text-emerald-400" : net < 0 ? "text-rose-600 dark:text-rose-400" : ""} />
      </dl>

      {transactions.length === 0 && scheduled.length === 0 ? (
        <EmptyState icon={CalendarX2} title="Nothing on this date" description="Add a transaction to record income or spending for this day." className="border-t border-slate-200/70 py-10 dark:border-navy-800" />
      ) : null}

      {transactions.length > 0 && (
        <ul className="divide-y divide-slate-200/70 border-t border-slate-200/70 dark:divide-navy-800 dark:border-navy-800">
          {transactions.map((t) => <TransactionRow key={t.id} transaction={t} onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} />)}
        </ul>
      )}

      {scheduled.length > 0 && (
        <div className="border-t border-slate-200/70 px-5 py-4 dark:border-navy-800">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><CalendarClock className="h-4 w-4 text-navy-400" aria-hidden="true" />Scheduled</h3>
          <p className="text-xs text-navy-500 dark:text-navy-300">Not recorded yet. These don't affect your balance until the date arrives.</p>
          <ul className="mt-3 space-y-2">
            {scheduled.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 px-3 py-2 dark:border-navy-600">
                <CategoryIcon type={r.type} category={r.category} className="h-9 w-9" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.name}</span>
                <span className={`text-sm font-semibold tabular-nums ${r.type === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {r.type === "income" ? "+" : "−"}{formatCents(r.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
