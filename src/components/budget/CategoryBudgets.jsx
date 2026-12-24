import { Pencil, Plus } from "lucide-react";
import Card from "../ui/Card";
import IconButton from "../ui/IconButton";
import Button from "../ui/Button";
import { formatCents } from "../../lib/format";
import BudgetProgress from "./BudgetProgress";
import { LEVELS } from "./levels";

function CategoryRow({ category: c, onEdit }) {
  const s = c.status;
  const level = LEVELS[s.level];
  const Icon = c.icon;
  const over = s.hasLimit && s.remaining < 0;

  return (
    <li className="px-5 py-4">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700 dark:bg-navy-800 dark:text-navy-200">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <p className="truncate text-sm font-medium">{c.label}</p>
            <p className="shrink-0 text-sm tabular-nums">
              <span className="font-semibold">{formatCents(s.spent)}</span>
              {s.hasLimit && <span className="text-navy-400 dark:text-navy-300"> / {formatCents(s.limit)}</span>}
            </p>
          </div>
          <BudgetProgress status={s} label={`${c.label} budget`} className="mt-2" />
          <div className="mt-1.5 flex items-center justify-between text-xs">
            {s.hasLimit ? (
              <>
                <span className={level.text}>{s.percent === null ? level.label : `${s.percent}% used`}</span>
                <span className={over ? level.text : "text-navy-500 dark:text-navy-300"}>
                  {over ? `${formatCents(s.overBy)} over` : `${formatCents(s.remaining)} left`}
                </span>
              </>
            ) : (
              <span className="text-navy-400 dark:text-navy-300">{s.spent > 0 ? "Spending with no limit" : "No limit set"}</span>
            )}
          </div>
        </div>
        {s.hasLimit ? (
          <IconButton icon={Pencil} label={`Edit ${c.label} limit`} onClick={() => onEdit(c)} />
        ) : (
          <Button variant="secondary" size="sm" icon={Plus} onClick={() => onEdit(c)} aria-label={`Set ${c.label} limit`}>
            <span className="hidden sm:inline">Set limit</span>
          </Button>
        )}
      </div>
    </li>
  );
}

export default function CategoryBudgets({ categories, view, onEdit }) {
  const { allocated, unallocated } = view;
  let note = null;
  if (allocated > 0 && unallocated !== null) {
    note = unallocated >= 0
      ? `${formatCents(allocated)} assigned to categories · ${formatCents(unallocated)} unassigned`
      : `Category limits total ${formatCents(allocated)}, which is ${formatCents(-unallocated)} more than your monthly budget`;
  } else if (allocated > 0) note = `${formatCents(allocated)} assigned to categories`;

  return (
    <Card className="overflow-hidden">
      <div className="px-5 pb-3 pt-5">
        <h2 className="text-base font-semibold">Category Budgets</h2>
        <p className={`text-sm ${unallocated !== null && unallocated < 0 ? "text-amber-600 dark:text-amber-400" : "text-navy-500 dark:text-navy-300"}`}>
          {note ?? "Set a spending limit for each category."}
        </p>
      </div>
      <ul className="divide-y divide-slate-200/70 border-t border-slate-200/70 dark:divide-navy-800 dark:border-navy-800">
        {categories.map((c) => <CategoryRow key={c.id} category={c} onEdit={onEdit} />)}
      </ul>
    </Card>
  );
}
