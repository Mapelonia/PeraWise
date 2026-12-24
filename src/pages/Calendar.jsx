import { useMemo, useState } from "react";
import { CalendarCheck, ChevronLeft, ChevronRight } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import CalendarGrid from "../components/calendar/CalendarGrid";
import DayDetails from "../components/calendar/DayDetails";
import useTransactionModals from "../components/transactions/useTransactionModals";
import { useRecurring } from "../context/RecurringContext";
import { useTransactions } from "../context/TransactionsContext";
import { EMPTY_DAY, buildMonthGrid, dailyTotals, monthTitle, monthTotals } from "../lib/calendar";
import { formatCents } from "../lib/format";
import { shiftMonthKey } from "../lib/budget";
import { scheduledInRange, scheduledOnDate } from "../lib/recurring";

const MIN_MONTH = "2000-01";
const MAX_MONTH = "2100-12";
const signed = (c) => (c > 0 ? "+" : c < 0 ? "−" : "") + formatCents(Math.abs(c));

export default function Calendar() {
  const { transactions } = useTransactions();
  const { rules, today } = useRecurring();
  const manager = useTransactionModals();

  const [monthKey, setMonthKey] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);

  const cells = useMemo(() => buildMonthGrid(monthKey), [monthKey]);
  const first = cells[0].iso, last = cells[cells.length - 1].iso;
  const totals = useMemo(() => dailyTotals(transactions, first, last), [transactions, first, last]);
  const scheduled = useMemo(() => scheduledInRange(rules, today, first, last), [rules, today, first, last]);
  const month = useMemo(() => monthTotals(totals, monthKey), [totals, monthKey]);

  const dayTx = useMemo(() => transactions.filter((t) => t.date === selected).sort((a, b) => b.createdAt - a.createdAt), [transactions, selected]);
  const dayScheduled = useMemo(() => scheduledOnDate(rules, selected, today), [rules, selected, today]);

  const go = (key) => {
    if (key < MIN_MONTH || key > MAX_MONTH) return;
    setMonthKey(key);
    setSelected(key === today.slice(0, 7) ? today : `${key}-01`);
  };
  const pick = (iso) => {
    setSelected(iso);
    if (iso.slice(0, 7) !== monthKey) setMonthKey(iso.slice(0, 7));
  };

  const nav = (
    <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-navy-700 dark:bg-navy-900">
      <button type="button" aria-label="Previous month" disabled={monthKey <= MIN_MONTH} onClick={() => go(shiftMonthKey(monthKey, -1))}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-navy-500 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:text-navy-200 dark:hover:bg-navy-800">
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <span className="min-w-[9rem] text-center text-sm font-semibold" aria-live="polite">{monthTitle(monthKey)}</span>
      <button type="button" aria-label="Next month" disabled={monthKey >= MAX_MONTH} onClick={() => go(shiftMonthKey(monthKey, 1))}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-navy-500 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:text-navy-200 dark:hover:bg-navy-800">
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className="animate-fade-up space-y-4">
      <PageHeader
        title="Calendar"
        description="See your income and spending day by day."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(monthKey !== today.slice(0, 7) || selected !== today) && <Button variant="secondary" icon={CalendarCheck} onClick={() => { setMonthKey(today.slice(0, 7)); setSelected(today); }}>Today</Button>}
            {nav}
          </div>
        }
      />

      <dl className="grid grid-cols-3 gap-3" aria-label={`${monthTitle(monthKey)} totals`}>
        <Card className="p-4"><dt className="text-xs text-navy-500 dark:text-navy-300">Income</dt><dd className="mt-1 text-base font-bold tabular-nums text-emerald-600 dark:text-emerald-400 sm:text-lg">{formatCents(month.income)}</dd></Card>
        <Card className="p-4"><dt className="text-xs text-navy-500 dark:text-navy-300">Expenses</dt><dd className="mt-1 text-base font-bold tabular-nums text-rose-600 dark:text-rose-400 sm:text-lg">{formatCents(month.expense)}</dd></Card>
        <Card className="p-4"><dt className="text-xs text-navy-500 dark:text-navy-300">Net cash flow</dt><dd className={`mt-1 text-base font-bold tabular-nums sm:text-lg ${month.net > 0 ? "text-emerald-600 dark:text-emerald-400" : month.net < 0 ? "text-rose-600 dark:text-rose-400" : ""}`}>{signed(month.net)}</dd></Card>
      </dl>

      <div className="grid items-start gap-4 xl:grid-cols-5">
        <Card className="p-3 sm:p-5 xl:col-span-3">
          <CalendarGrid cells={cells} totals={totals} scheduled={scheduled} selected={selected} today={today} onSelect={pick} />
        </Card>
        <div className="xl:col-span-2">
          <DayDetails
            date={selected}
            isToday={selected === today}
            data={totals.get(selected) ?? EMPTY_DAY}
            transactions={dayTx}
            scheduled={dayScheduled}
            onAdd={manager.openAdd}
            onOpen={manager.openDetails}
            onEdit={manager.openEdit}
            onDelete={manager.askDelete}
          />
        </div>
      </div>

      {manager.modals}
    </div>
  );
}

