import { History } from "lucide-react";
import Card from "../ui/Card";
import EmptyState from "../ui/EmptyState";
import { formatCents } from "../../lib/format";
import { formatMonthKey } from "../../lib/budget";
import StatusChip from "./StatusChip";

export default function BudgetHistory({ rows, selectedKey, onSelect }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pb-3 pt-5">
        <h2 className="text-base font-semibold">Budget History</h2>
        <p className="text-sm text-navy-500 dark:text-navy-300">Each month keeps its own budget and results.</p>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={History} title="No budget history yet" description="Months appear here once you set a budget." className="py-10" />
      ) : (
        <ul className="divide-y divide-slate-200/70 border-t border-slate-200/70 dark:divide-navy-800 dark:border-navy-800">
          {rows.map((r) => {
            const s = r.status;
            return (
              <li key={r.key}>
                <button
                  type="button"
                  onClick={() => onSelect(r.key)}
                  aria-current={r.key === selectedKey ? "true" : undefined}
                  className={`flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-navy-800/50 ${
                    r.key === selectedKey ? "bg-emerald-50/60 dark:bg-emerald-500/5" : ""
                  }`}
                >
                  <span className="min-w-[8rem]">
                    <span className="block text-sm font-medium">{formatMonthKey(r.key)}</span>
                    {r.carriedFrom && <span className="block text-xs text-navy-400 dark:text-navy-300">Carried over</span>}
                  </span>
                  <span className="text-sm tabular-nums text-navy-500 dark:text-navy-300">
                    {s.hasLimit ? `${formatCents(s.spent)} of ${formatCents(s.limit)}` : `${formatCents(s.spent)} spent · no monthly limit`}
                  </span>
                  <StatusChip level={s.level} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
