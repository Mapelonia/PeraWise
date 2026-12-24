import { Pencil, Trash2 } from "lucide-react";
import { getCategory, getPaymentMethod } from "../../config/categories";
import { formatDate, formatDateTime } from "../../lib/format";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import { Amount, CategoryIcon } from "./TransactionRow";

function Item({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <dt className="text-sm text-navy-500 dark:text-navy-300">{label}</dt>
      <dd className="break-words text-right text-sm font-medium">{children}</dd>
    </div>
  );
}

export default function TransactionDetails({ transaction: t, onClose, onEdit, onDelete }) {
  return (
    <Modal
      open={Boolean(t)}
      onClose={onClose}
      title="Transaction details"
      footer={t && (
        <>
          <Button variant="secondary" icon={Trash2} onClick={() => onDelete(t)} className="text-rose-600 dark:text-rose-400">Delete</Button>
          <Button icon={Pencil} onClick={() => onEdit(t)}>Edit</Button>
        </>
      )}
    >
      {t && (
        <>
          <div className="flex flex-col items-center py-2 text-center">
            <CategoryIcon type={t.type} category={t.category} className="h-14 w-14" />
            <Amount type={t.type} cents={t.amountCents} className="mt-3 text-3xl" />
            <p className="mt-1 text-sm capitalize text-navy-500 dark:text-navy-300">{t.type}</p>
          </div>
          <dl className="mt-2 divide-y divide-slate-200/70 dark:divide-navy-800">
            <Item label="Category">{getCategory(t.type, t.category)?.label ?? "Uncategorized"}</Item>
            <Item label="Date">{formatDate(t.date, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}</Item>
            <Item label="Payment method">{getPaymentMethod(t.paymentMethod)?.label ?? "Unknown"}</Item>
            <Item label="Description">{t.description || <span className="font-normal text-navy-400">No description</span>}</Item>
            {t.recurringId && <Item label="Recurring">Recorded from a schedule{t.occurrenceDate ? ` (due ${formatDate(t.occurrenceDate)})` : ""}</Item>}
            <Item label="Added">{formatDateTime(t.createdAt)}</Item>
            {t.updatedAt !== t.createdAt && <Item label="Last edited">{formatDateTime(t.updatedAt)}</Item>}
          </dl>
        </>
      )}
    </Modal>
  );
}

