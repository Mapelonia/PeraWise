import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarCheck, Info, Pencil, Plus, TriangleAlert } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import BudgetSummaryCard from "../components/budget/BudgetSummaryCard";
import BudgetAlerts from "../components/budget/BudgetAlerts";
import CategoryBudgets from "../components/budget/CategoryBudgets";
import BudgetHistory from "../components/budget/BudgetHistory";
import LimitModal from "../components/budget/LimitModal";
import { useBudgets } from "../context/BudgetContext";
import { useToast } from "../context/ToastContext";
import { useTransactions } from "../context/TransactionsContext";
import { budgetHistory, buildBudgetView, collectAlerts, formatMonthKey, shiftMonthKey } from "../lib/budget";
import { formatCents } from "../lib/format";

const MIN_MONTH = "2000-01";

export default function Budget() {
  const { months, currentKey, storageError, setTotalLimit, setCategoryLimit } = useBudgets();
  const { transactions } = useTransactions();
  const toast = useToast();

  const [monthKey, setMonthKey] = useState(currentKey);
  const [modal, setModal] = useState(null); // { scope: "total" | categoryId, label }

  const maxMonth = shiftMonthKey(currentKey, 12);
  const record = months[monthKey] ?? null;
  const view = useMemo(() => buildBudgetView(record, transactions, monthKey), [record, transactions, monthKey]);
  const alerts = useMemo(() => collectAlerts(view), [view]);
  const history = useMemo(() => budgetHistory(months, transactions), [months, transactions]);

  const monthLabel = formatMonthKey(monthKey);
  const isCurrent = monthKey === currentKey;
  const initialCents = modal ? (modal.scope === "total" ? view.total.limit : view.categories.find((c) => c.id === modal.scope)?.status.limit) ?? null : null;

  const apply = (cents) => {
    modal.scope === "total" ? setTotalLimit(monthKey, cents) : setCategoryLimit(monthKey, modal.scope, cents);
    toast.success(cents === null ? "Budget limit removed" : "Budget saved");
    setModal(null);
  };

  const monthNav = (
    <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-navy-700 dark:bg-navy-900">
      <button type="button" aria-label="Previous month" disabled={monthKey <= MIN_MONTH} onClick={() => setMonthKey((k) => shiftMonthKey(k, -1))}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-navy-500 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:text-navy-200 dark:hover:bg-navy-800">
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <span className="min-w-[8.5rem] text-center text-sm font-semibold" aria-live="polite">{monthLabel}</span>
      <button type="button" aria-label="Next month" disabled={monthKey >= maxMonth} onClick={() => setMonthKey((k) => shiftMonthKey(k, 1))}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-navy-500 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:text-navy-200 dark:hover:bg-navy-800">
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <div className="animate-fade-up space-y-4">
      <PageHeader
        title="Budget"
        description="Plan your spending each month and watch your progress."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isCurrent && <Button variant="secondary" icon={CalendarCheck} onClick={() => setMonthKey(currentKey)}>This month</Button>}
            {monthNav}
          </div>
        }
      />

      {storageError && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {storageError}
        </div>
      )}

      {view.carriedFrom && (
        <div className="flex items-start gap-3 rounded-2xl bg-navy-50 px-4 py-3 text-sm text-navy-700 dark:bg-navy-800/60 dark:text-navy-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            A new budget period started for {monthLabel}. Your limits were carried over from {formatMonthKey(view.carriedFrom)}, and spending starts again from {formatCents(0)}. Edit any limit to change it.
          </p>
        </div>
      )}

      <BudgetAlerts alerts={alerts} />

      <div className="grid items-start gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2 lg:col-start-1 lg:row-start-1">
          <BudgetSummaryCard
            status={view.total}
            monthLabel={monthLabel}
            emptyText={`No monthly budget for ${monthLabel}`}
            action={
              <Button icon={view.total.hasLimit ? Pencil : Plus} variant={view.total.hasLimit ? "secondary" : "primary"} onClick={() => setModal({ scope: "total", label: "Monthly budget" })}>
                {view.total.hasLimit ? "Edit budget" : "Set monthly budget"}
              </Button>
            }
          />
        </div>
        <div className="lg:col-span-3 lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <CategoryBudgets categories={view.categories} view={view} onEdit={(c) => setModal({ scope: c.id, label: c.label })} />
        </div>
        <div className="lg:col-span-2 lg:col-start-1 lg:row-start-2">
          <BudgetHistory rows={history} selectedKey={monthKey} onSelect={setMonthKey} />
        </div>
      </div>

      <LimitModal
        open={Boolean(modal)}
        title={modal ? `${modal.label} limit` : ""}
        description={`For ${monthLabel}. Spending is counted from your expense transactions.`}
        initialCents={initialCents}
        onSave={apply}
        onRemove={() => apply(null)}
        onClose={() => setModal(null)}
      />
    </div>
  );
}
