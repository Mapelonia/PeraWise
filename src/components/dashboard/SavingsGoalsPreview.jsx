import { Link } from "react-router-dom";
import { PiggyBank, Plus } from "lucide-react";
import Card from "../ui/Card";
import EmptyState from "../ui/EmptyState";
import GoalProgress from "../savings/GoalProgress";
import { formatCents, formatDate } from "../../lib/format";
import { describeDue, goalStatus } from "../../lib/savings";

// Compact list of the soonest active goals.
export default function SavingsGoalsPreview({ goals, today, limit = 3 }) {
  const active = goals.filter((g) => !g.completed).sort((a, b) => a.targetDate.localeCompare(b.targetDate)).slice(0, limit);
  return (
    <Card className="h-full overflow-hidden">
      <div className="flex items-center justify-between px-5 pb-2 pt-5">
        <h2 className="text-base font-semibold">Savings Goals</h2>
        <Link to="/savings-goals" className="rounded-lg px-2 py-1 text-sm font-medium text-emerald-600 transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10">
          View all
        </Link>
      </div>
      {active.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No active goals"
          description="Create a goal to start saving."
          className="py-10"
          action={<Link to="/savings-goals" className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-600"><Plus className="h-4 w-4" aria-hidden="true" />New goal</Link>}
        />
      ) : (
        <ul className="space-y-4 px-5 pb-5 pt-2">
          {active.map((g) => {
            const s = goalStatus(g, today);
            return (
              <li key={g.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-medium">{g.name}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{s.percent === null ? "—" : `${s.percent}%`}</span>
                </div>
                <GoalProgress status={s} label={`${g.name} progress`} className="mt-1.5" />
                <p className="mt-1 flex justify-between text-xs text-navy-500 dark:text-navy-300">
                  <span className="tabular-nums">{formatCents(s.current)} of {formatCents(s.target)}</span>
                  <span>{describeDue(s)} · {formatDate(g.targetDate)}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
