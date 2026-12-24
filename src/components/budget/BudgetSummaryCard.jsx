import { PieChart } from "lucide-react";
import Card from "../ui/Card";
import { formatCents } from "../../lib/format";
import BudgetProgress from "./BudgetProgress";
import StatusChip from "./StatusChip";
import { LEVELS } from "./levels";

function Figure({ label, value, className = "" }) {
  return (
    <div>
      <dt className="text-xs text-navy-500 dark:text-navy-300">{label}</dt>
      <dd className={`mt-0.5 text-sm font-semibold tabular-nums sm:text-base ${className}`}>{value}</dd>
    </div>
  );
}

// Shared by the Dashboard and the Budget page. `action` is a button/link rendered for the empty or footer area.
export default function BudgetSummaryCard({ status, monthLabel, action, emptyText = "No budget set for this month", className = "" }) {
  const level = LEVELS[status.level];
  const over = status.hasLimit && status.remaining < 0;

  return (
    <Card hover className={`p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-navy-500 dark:text-navy-300">Monthly Budget</p>
          <p className="text-xs text-navy-400 dark:text-navy-300">{monthLabel}</p>
        </div>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy-700 dark:bg-navy-800 dark:text-navy-200">
          <PieChart className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>

      {!status.hasLimit ? (
        <div className="mt-3">
          <p className="text-2xl font-bold tracking-tight">Not set</p>
          <p className="mt-1 text-sm text-navy-400 dark:text-navy-300">
            {emptyText}
            {status.spent > 0 && <> · {formatCents(status.spent)} spent</>}
          </p>
          <BudgetProgress status={status} label="Budget progress" className="mt-4" />
          {action && <div className="mt-4">{action}</div>}
        </div>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-2xl font-bold tracking-tight tabular-nums">{formatCents(status.limit)}</p>
            <StatusChip level={status.level} />
          </div>
          <BudgetProgress status={status} label="Budget progress" className="mt-4" />
          <dl className="mt-4 grid grid-cols-3 gap-3">
            <Figure label="Spent" value={formatCents(status.spent)} />
            <Figure label={over ? "Over by" : "Remaining"} value={formatCents(over ? status.overBy : status.remaining)} className={over ? level.text : ""} />
            <Figure label="Used" value={status.percent === null ? "—" : `${status.percent}%`} className={level.text} />
          </dl>
          {action && <div className="mt-4">{action}</div>}
        </>
      )}
    </Card>
  );
}
