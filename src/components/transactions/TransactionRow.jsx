import { Eye, Pencil, Repeat, Trash2 } from "lucide-react";
import { getCategory, getPaymentMethod } from "../../config/categories";
import { formatCents, formatDate } from "../../lib/format";
import IconButton from "../ui/IconButton";

export function CategoryIcon({ type, category, className = "h-10 w-10" }) {
  const Icon = getCategory(type, category)?.icon;
  const tone =
    type === "income"
      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400"
      : "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400";
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-xl ${tone} ${className}`}>
      {Icon && <Icon className="h-5 w-5" aria-hidden="true" />}
    </span>
  );
}

export function Amount({ type, cents, className = "" }) {
  return (
    <span className={`font-semibold tabular-nums ${type === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"} ${className}`}>
      {type === "income" ? "+" : "−"}{formatCents(cents)}
    </span>
  );
}

// Reusable row. Pass onOpen/onEdit/onDelete to make it interactive.
export default function TransactionRow({ transaction: t, onOpen, onEdit, onDelete }) {
  const category = getCategory(t.type, t.category)?.label ?? "Uncategorized";
  const method = getPaymentMethod(t.paymentMethod)?.label;
  const title = t.description || category;

  const content = (
    <>
      <CategoryIcon type={t.type} category={t.category} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <span className="truncate">{title}</span>
          {t.recurringId && <Repeat className="h-3.5 w-3.5 shrink-0 text-navy-400 dark:text-navy-300" aria-label="Recurring transaction" />}
        </span>
        <span className="block truncate text-xs text-navy-500 dark:text-navy-300">
          {t.description ? `${category} · ` : ""}{formatDate(t.date)}{method ? ` · ${method}` : ""}
        </span>
      </span>
      <Amount type={t.type} cents={t.amountCents} className="text-sm sm:text-base" />
    </>
  );

  return (
    <li className="group flex items-center gap-1 px-2 transition-colors hover:bg-slate-50 dark:hover:bg-navy-800/50 sm:px-3">
      {onOpen ? (
        <button
          type="button"
          onClick={() => onOpen(t)}
          aria-label={`View details: ${title}`}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-3 text-left"
        >
          {content}
        </button>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 px-2 py-3">{content}</div>
      )}
      {(onEdit || onDelete || onOpen) && (
        <div className="flex shrink-0 items-center">
          {onOpen && <IconButton icon={Eye} label="View details" onClick={() => onOpen(t)} className="hidden sm:flex" />}
          {onEdit && <IconButton icon={Pencil} label="Edit transaction" onClick={() => onEdit(t)} />}
          {onDelete && <IconButton icon={Trash2} label="Delete transaction" tone="danger" onClick={() => onDelete(t)} />}
        </div>
      )}
    </li>
  );
}

