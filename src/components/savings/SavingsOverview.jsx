import { CircleCheck, PiggyBank, Target, TrendingUp } from "lucide-react";
import StatCard from "../ui/StatCard";
import { formatCents } from "../../lib/format";
import GoalProgress from "./GoalProgress";

export default function SavingsOverview({ summary, position }) {
  const bar = { barPercent: summary.barPercent, percent: summary.progress, reached: summary.progress === 100 };
  return (
    <div className="space-y-3">
      <section aria-label="Savings summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Savings" value={formatCents(summary.total)} icon={PiggyBank} accent="emerald"
          hint={summary.total > 0 ? "Held across your goals" : "Nothing saved yet"} />
        <StatCard title="Active Goals" value={summary.active} icon={Target}
          hint={summary.active ? `${formatCents(summary.activeTarget)} in targets` : "No active goals"} />
        <StatCard title="Completed Goals" value={summary.completed} icon={CircleCheck} accent="emerald"
          hint={summary.completed ? "Well done" : "None completed yet"} />
        <StatCard title="Savings Progress" value={summary.progress === null ? "—" : `${summary.progress}%`} icon={TrendingUp} accent="emerald"
          hint={summary.progress === null ? "Create a goal to track progress" : `${formatCents(summary.activeCurrent)} of ${formatCents(summary.activeTarget)}`}>
          {summary.progress !== null && <GoalProgress status={bar} label="Overall savings progress" className="mt-3" />}
        </StatCard>
      </section>
      <p className="text-sm text-navy-500 dark:text-navy-300">
        Saving is a transfer, so it doesn't change your net worth: {formatCents(position.netWorth)} = {formatCents(position.available)} available + {formatCents(position.savings)} in savings.
      </p>
    </div>
  );
}
