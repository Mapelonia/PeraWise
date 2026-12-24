import { useState } from "react";
import { getCategory } from "../../config/categories";
import { useToast } from "../../context/ToastContext";
import { useTransactions } from "../../context/TransactionsContext";
import { formatCents } from "../../lib/format";
import ConfirmDialog from "../ui/ConfirmDialog";
import TransactionDetails from "./TransactionDetails";
import TransactionForm from "./TransactionForm";

// Add / edit / view / delete flows for pages that embed transactions (the Calendar).
export default function useTransactionModals() {
  const { transactions, deleteTransaction } = useTransactions();
  const toast = useToast();
  const [form, setForm] = useState({ open: false, transaction: null, date: "" });
  const [detailsId, setDetailsId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const details = detailsId ? transactions.find((t) => t.id === detailsId) ?? null : null;
  const openAdd = (date = "") => setForm({ open: true, transaction: null, date });
  const openEdit = (t) => { setDetailsId(null); setForm({ open: true, transaction: t, date: "" }); };
  const askDelete = (t) => { setDetailsId(null); setDeleteTarget(t); };

  const modals = (
    <>
      <TransactionForm
        key={`${form.transaction?.id ?? "new"}-${form.date}`}
        open={form.open}
        transaction={form.transaction}
        defaultDate={form.date}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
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
            {deleteTarget.recurringId && <p className="mt-1">The schedule keeps running, and this occurrence will not be recorded again.</p>}
            <p className="mt-1">This cannot be undone.</p>
          </>
        )}
        onConfirm={() => { deleteTransaction(deleteTarget.id); setDeleteTarget(null); toast.success("Transaction deleted"); }}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );

  return { openAdd, openEdit, askDelete, openDetails: (t) => setDetailsId(t.id), modals };
}
