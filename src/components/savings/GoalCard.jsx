import { ArrowDownToLine, ArrowUpFromLine, CalendarDays, CircleCheck, History, Pencil, RotateCcw, Target, Trash2 } from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import { formatCents, formatDate, toISODate } from "../../lib/format";
import { describeDue, goalStatus } from "../../lib/savings";
import GoalProgress from "./GoalProgress";

const DUE_TONE = {
  overdue: "text-rose-600 dark:text-rose-400",
  today: "text-amber-600 dark:text-amber-400",
  upcoming: "text-navy-500 dark:text-navy-300",
  completed: "text-emerald-600 dark:text-emerald-400",
};

export default function GoalCard({ goal, today, onEdit, onDelete, onAdd, onWithdraw, onHistory, onComplete, onReopen }) {
  const s = goalStatus(goal, today);

  return (
    <Card hover className="flex flex-col p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
          {goal.completed ? <CircleCheck className="h-5 w-5" aria-hidden="true" /> : <Target className="h-5 w-5" aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold">{goal.name}</h3>
          {goal.description && <p className="mt-0.5 line-clamp-2 text-sm text-navy-500 dark:text-navy-300">{goal.description}</p>}
        </div>
        <div className="-mr-2 -mt-1 flex shrink-0">
          <IconButton icon={Pencil} label={`Edit ${goal.name}`} onClick={() => onEdit(goal)} />
          <IconButton icon={Trash2} label={`Delete ${goal.name}`} tone="danger" onClick={() => onDelete(goal)} />
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-2xl font-bold tracking-tight tabular-nums">{formatCents(s.current)}</p>
          <p className="text-sm text-navy-500 dark:text-navy-300">of {formatCents(s.target)}</p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold tabular-nums text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
          {s.percent === null ? "—" : `${s.percent}%`}
        </span>
      </div>

      <GoalProgress status={s} completed={goal.completed} label={`${goal.name} progress`} className="mt-3" />

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-navy-500 dark:text-navy-300">{s.overBy > 0 ? "Over target by" : "Remaining"}</dt>
          <dd className="mt-0.5 font-semibold tabular-nums">{formatCents(s.overBy > 0 ? s.overBy : s.remaining)}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-1 text-xs text-navy-500 dark:text-navy-300"><CalendarDays className="h-3 w-3" aria-hidden="true" />Target date</dt>
          <dd className="mt-0.5 font-semibold">{formatDate(goal.targetDate)}</dd>
          <dd className={`text-xs ${DUE_TONE[s.due]}`}>
            {goal.completed && goal.completedAt ? `Completed ${formatDate(toISODate(new Date(goal.completedAt)))}` : describeDue(s)}
          </dd>
        </div>
      </dl>

      {s.reached && !goal.completed && (
        <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
          Target reached. Mark this goal as completed when you're ready.
        </p>
      )}
      {goal.completed && s.current > 0 && (
        <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-sm text-navy-600 dark:bg-navy-800/60 dark:text-navy-200">
          {formatCents(s.current)} is still held here. Withdraw it when you use it, then record the purchase as an expense.
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-2 pt-5">
        {!goal.completed && <Button size="sm" icon={ArrowDownToLine} onClick={() => onAdd(goal)}>Add money</Button>}
        <Button size="sm" variant="secondary" icon={ArrowUpFromLine} disabled={s.current <= 0} onClick={() => onWithdraw(goal)}>Withdraw</Button>
        {goal.completed ? (
          <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => onReopen(goal)}>Reopen</Button>
        ) : (
          <Button size="sm" variant={s.reached ? "primary" : "secondary"} icon={CircleCheck} onClick={() => onComplete(goal)}>Complete</Button>
        )}
        <Button size="sm" variant="ghost" icon={History} onClick={() => onHistory(goal)}>History</Button>
      </div>
    </Card>
  );
}

