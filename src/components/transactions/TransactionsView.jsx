import { useEffect, useMemo, useState } from "react";
import { FilterX, Plus, SearchX, TriangleAlert } from "lucide-react";
import { useTransactions } from "../../context/TransactionsContext";
import { useToast } from "../../context/ToastContext";
import { getCategory } from "../../config/categories";
import { formatCents } from "../../lib/format";
import { DEFAULT_FILTERS, applyFilters, sumByType } from "../../lib/transactionFilters";
import PageHeader from "../ui/PageHeader";
import Card from "../ui/Card";
import Button from "../ui/Button";
import EmptyState from "../ui/EmptyState";
import ConfirmDialog from "../ui/ConfirmDialog";
import TransactionFilters from "./TransactionFilters";
import TransactionForm from "./TransactionForm";
import TransactionDetails from "./TransactionDetails";
import TransactionRow from "./TransactionRow";

const PAGE_SIZE = 50; // rows rendered at a time, so very long histories stay fast

// Shared by Transactions (all), Income and Expenses (lockedType).
export default function TransactionsView({ title, description, lockedType = null, emptyIcon, emptyTitle, emptyDescription }) {
  const { transactions, deleteTransaction, storageError } = useTransactions();
  const toast = useToast();

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [form, setForm] = useState({ open: false, transaction: null });
  const [detailsId, setDetailsId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [shown, setShown] = useState(PAGE_SIZE);

  const scoped = useMemo(() => (lockedType ? transactions.filter((t) => t.type === lockedType) : transactions), [transactions, lockedType]);
  const visible = useMemo(() => applyFilters(scoped, filters, lockedType), [scoped, filters, lockedType]);
  const totals = useMemo(() => sumByType(visible), [visible]);
  useEffect(() => setShown(PAGE_SIZE), [filters, lockedType]);
  const details = detailsId ? transactions.find((t) => t.id === detailsId) ?? null : null;

  const openAdd = () => setForm({ open: true, transaction: null });
  const openEdit = (t) => { setDetailsId(null); setForm({ open: true, transaction: t }); };
  const closeForm = () => setForm((f) => ({ ...f, open: false }));
  const askDelete = (t) => { setDetailsId(null); setDeleteTarget(t); };

  const confirmDelete = () => {
    deleteTransaction(deleteTarget.id);
    setDeleteTarget(null);
    toast.success("Transaction deleted");
  };

  const noun = lockedType ? lockedType : "transaction";

  return (
    <div className="animate-fade-up space-y-4">
      <PageHeader
        title={title}
        description={description}
        actions={<Button icon={Plus} onClick={openAdd}>Add {noun}</Button>}
      />

      {storageError && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {storageError}
        </div>
      )}

      {scoped.length > 0 && <TransactionFilters filters={filters} onChange={setFilters} lockedType={lockedType} />}

      <Card className="overflow-hidden">
        {scoped.length === 0 ? (
          <EmptyState
            icon={emptyIcon}
            title={emptyTitle}
            description={emptyDescription}
            className="py-20"
            action={<Button icon={Plus} onClick={openAdd}>Add your first {noun}</Button>}
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No matching transactions"
            description="Try a different search or adjust your filters."
            className="py-16"
            action={<Button variant="secondary" icon={FilterX} onClick={() => setFilters({ ...DEFAULT_FILTERS })}>Clear filters</Button>}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b border-slate-200/70 px-5 py-3 text-sm dark:border-navy-800" aria-live="polite">
              <span className="text-navy-500 dark:text-navy-300">
                Showing {visible.length} of {scoped.length} {scoped.length === 1 ? "transaction" : "transactions"}
              </span>
              <span className="flex gap-4 font-medium tabular-nums">
                {lockedType !== "expense" && <span className="text-emerald-600 dark:text-emerald-400">+{formatCents(totals.income)}</span>}
                {lockedType !== "income" && <span className="text-rose-600 dark:text-rose-400">−{formatCents(totals.expense)}</span>}
              </span>
            </div>
            <ul className="divide-y divide-slate-200/70 dark:divide-navy-800">
              {visible.slice(0, shown).map((t) => (
                <TransactionRow key={t.id} transaction={t} onOpen={(x) => setDetailsId(x.id)} onEdit={openEdit} onDelete={askDelete} />
              ))}
            </ul>
            {visible.length > shown && (
              <div className="border-t border-slate-200/70 p-3 text-center dark:border-navy-800">
                <Button variant="ghost" onClick={() => setShown((n) => n + PAGE_SIZE)}>Show more ({visible.length - shown} remaining)</Button>
              </div>
            )}
          </>
        )}
      </Card>

      <TransactionForm
        key={form.transaction?.id ?? "new"}
        open={form.open}
        transaction={form.transaction}
        defaultType={lockedType ?? "expense"}
        lockType={Boolean(lockedType)}
        onClose={closeForm}
      />
      <TransactionDetails transaction={details} onClose={() => setDetailsId(null)} onEdit={openEdit} onDelete={askDelete} />
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete transaction?"
        message={deleteTarget && (
          <>
            <p>
              <strong>{deleteTarget.description || getCategory(deleteTarget.type, deleteTarget.category)?.label}</strong>{" "}
              ({deleteTarget.type === "income" ? "+" : "−"}{formatCents(deleteTarget.amountCents)}) will be permanently removed.
            </p>
            <p className="mt-1">This cannot be undone.</p>
          </>
        )}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

