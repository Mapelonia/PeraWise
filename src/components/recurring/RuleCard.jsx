import { CalendarClock, Pause, Pencil, Play, Trash2 } from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import { CategoryIcon } from "../transactions/TransactionRow";
import { getCategory, getPaymentMethod } from "../../config/categories";
import { formatCents, formatDate } from "../../lib/format";
import { describeSchedule, nextOccurrence, ruleState } from "../../lib/recurring";

const STATE = {
  active: { label: "Active", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" },
  paused: { label: "Paused", cls: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300" },
  ended: { label: "Ended", cls: "bg-slate-100 text-navy-600 dark:bg-navy-800 dark:text-navy-200" },
};

export default function RuleCard({ rule, today, onEdit, onDelete, onToggle }) {
  const state = ruleState(rule, today);
  const next = rule.status === "active" ? nextOccurrence(rule, today) : null;
  const income = rule.type === "income";
  const chip = STATE[state];

  return (
    <Card hover className="flex flex-col p-5">
      <div className="flex items-start gap-3">
        <CategoryIcon type={rule.type} category={rule.category} className="h-11 w-11" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold">{rule.name}</h3>
          <p className="truncate text-sm text-navy-500 dark:text-navy-300">
            {getCategory(rule.type, rule.category)?.label} · {getPaymentMethod(rule.paymentMethod)?.label}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${chip.cls}`}>{chip.label}</span>
      </div>

      <p className={`mt-4 text-2xl font-bold tracking-tight tabular-nums ${income ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
        {income ? "+" : "−"}{formatCents(rule.amountCents)}
      </p>
      <p className="text-sm text-navy-500 dark:text-navy-300">{describeSchedule(rule)}</p>

      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 shrink-0 text-navy-400" aria-hidden="true" />
          <dt className="sr-only">Next date</dt>
          <dd>{state === "paused" ? "Paused. Nothing will be recorded." : next ? `Next: ${formatDate(next)}` : "No more occurrences"}</dd>
        </div>
        {rule.endDate && <div className="pl-6 text-xs text-navy-500 dark:text-navy-300">Ends {formatDate(rule.endDate)}</div>}
        {rule.lastGeneratedDate && <div className="pl-6 text-xs text-navy-500 dark:text-navy-300">Last recorded {formatDate(rule.lastGeneratedDate)}</div>}
      </dl>

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
        {state !== "ended" && (
          <Button size="sm" variant="secondary" icon={rule.status === "paused" ? Play : Pause} onClick={() => onToggle(rule)}>
            {rule.status === "paused" ? "Resume" : "Pause"}
          </Button>
        )}
        <Button size="sm" variant="secondary" icon={Pencil} onClick={() => onEdit(rule)}>Edit</Button>
        <IconButton icon={Trash2} label={`Delete ${rule.name}`} tone="danger" onClick={() => onDelete(rule)} className="ml-auto" />
      </div>
    </Card>
  );
}
