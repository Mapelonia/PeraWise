import { useMemo, useState } from "react";
import { Check, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { CATEGORIES_BY_TYPE, MAX_CATEGORY_LABEL, MAX_CUSTOM_PER_TYPE } from "../../config/categories";
import { useBudgets } from "../../context/BudgetContext";
import { useCategories } from "../../context/CategoriesContext";
import { useRecurring } from "../../context/RecurringContext";
import { useToast } from "../../context/ToastContext";
import { useTransactions } from "../../context/TransactionsContext";
import { categoryUsage } from "../../lib/categoryUsage";
import Button from "../ui/Button";
import ConfirmDialog from "../ui/ConfirmDialog";
import IconButton from "../ui/IconButton";
import { Section } from "./Section";

function CategoryItem({ type, category, usage, onRename, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(category.label);
  const [error, setError] = useState("");
  const Icon = category.icon;

  const save = (e) => {
    e.preventDefault();
    const r = onRename(type, category.id, value);
    if (!r.ok) return setError(r.error);
    setEditing(false);
    setError("");
  };

  return (
    <li className="py-2.5">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-navy-600 dark:bg-navy-800 dark:text-navy-200"><Icon className="h-4 w-4" aria-hidden="true" /></span>
        {editing ? (
          <form onSubmit={save} className="flex min-w-0 flex-1 items-center gap-1">
            <input autoFocus aria-label={`New name for ${category.label}`} className="input !py-1.5" maxLength={MAX_CATEGORY_LABEL} value={value}
              aria-invalid={error ? "true" : undefined} onChange={(e) => { setValue(e.target.value); setError(""); }}
              onKeyDown={(e) => e.key === "Escape" && (setEditing(false), setValue(category.label), setError(""))} />
            <IconButton icon={Check} label="Save name" type="submit" />
            <IconButton icon={X} label="Cancel rename" onClick={() => { setEditing(false); setValue(category.label); setError(""); }} />
          </form>
        ) : (
          <>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{category.label}</span>
            {category.custom && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">Custom</span>}
            <IconButton icon={Pencil} label={`Rename ${category.label}`} onClick={() => { setEditing(true); setValue(category.label); }} />
            {category.custom && (
              <IconButton icon={Trash2} label={`Delete ${category.label}`} tone="danger" onClick={() => onDelete(category, usage)} />
            )}
          </>
        )}
      </div>
      {error && <p role="alert" className="ml-12 mt-1 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
    </li>
  );
}

export function CategoriesSection() {
  const { config, addCategory, renameCategory, deleteCategory } = useCategories();
  const { transactions } = useTransactions();
  const { rules } = useRecurring();
  const { months } = useBudgets();
  const toast = useToast();
  const [type, setType] = useState("expense");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);

  // `config` is a dependency so the list refreshes after every change.
  const list = useMemo(() => [...CATEGORIES_BY_TYPE[type]], [type, config]); // eslint-disable-line react-hooks/exhaustive-deps
  const usageFor = (c) => categoryUsage(type, c.id, { transactions, rules, budgetMonths: months });
  const customCount = config.custom[type].length;

  const add = (e) => {
    e.preventDefault();
    const r = addCategory(type, name);
    if (!r.ok) return setError(r.error);
    setName(""); setError("");
    toast.success("Category added");
  };
  const rename = (t, id, label) => { const r = renameCategory(t, id, label); if (r.ok) toast.success("Category renamed"); return r; };
  const askDelete = (category, usage) => {
    if (usage.total > 0) {
      const parts = [usage.transactions && `${usage.transactions} transaction${usage.transactions === 1 ? "" : "s"}`, usage.rules && `${usage.rules} recurring schedule${usage.rules === 1 ? "" : "s"}`, usage.budgets && `${usage.budgets} budget${usage.budgets === 1 ? "" : "s"}`].filter(Boolean).join(", ");
      toast.error(`"${category.label}" is used by ${parts}. Move or delete those first.`);
      return;
    }
    setPendingDelete(category);
  };

  return (
    <Section icon={Tags} title="Categories" description="Rename categories or add your own. Existing records keep their category when you rename it.">
      <div role="tablist" aria-label="Category type" className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-navy-800">
        {["expense", "income"].map((t) => (
          <button key={t} type="button" role="tab" aria-selected={type === t} onClick={() => { setType(t); setError(""); }}
            className={`rounded-lg px-4 py-1.5 text-sm font-medium capitalize transition-all duration-200 ${type === t ? "bg-white text-navy-900 shadow-sm dark:bg-navy-600 dark:text-white" : "text-navy-500 hover:text-navy-800 dark:text-navy-300 dark:hover:text-white"}`}>
            {t}
          </button>
        ))}
      </div>

      <ul className="mt-3 divide-y divide-slate-200/70 dark:divide-navy-800" aria-label={`${type} categories`}>
        {list.map((c) => <CategoryItem key={c.id} type={type} category={c} usage={usageFor(c)} onRename={rename} onDelete={askDelete} />)}
      </ul>

      <form onSubmit={add} noValidate className="mt-4">
        <label htmlFor="new-category" className="mb-1.5 block text-sm font-medium">Add a {type} category</label>
        <div className="flex gap-2">
          <input id="new-category" className="input" maxLength={MAX_CATEGORY_LABEL} placeholder="e.g. Pets" value={name}
            aria-invalid={error ? "true" : undefined} aria-describedby={error ? "new-category-error" : undefined}
            onChange={(e) => { setName(e.target.value); setError(""); }} />
          <Button type="submit" icon={Plus} disabled={customCount >= MAX_CUSTOM_PER_TYPE}>Add</Button>
        </div>
        {error && <p id="new-category-error" role="alert" className="mt-1.5 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
        <p className="mt-1.5 text-xs text-navy-500 dark:text-navy-300">{customCount} of {MAX_CUSTOM_PER_TYPE} custom {type} categories used.</p>
      </form>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete category?"
        message={pendingDelete && <p><strong>{pendingDelete.label}</strong> isn't used by any record, so it will be removed from the {type} list.</p>}
        onConfirm={() => { deleteCategory(type, pendingDelete.id); setPendingDelete(null); toast.success("Category deleted"); }}
        onCancel={() => setPendingDelete(null)}
      />
    </Section>
  );
}
