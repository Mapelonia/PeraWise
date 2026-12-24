import { History } from "lucide-react";
import Modal from "../ui/Modal";
import EmptyState from "../ui/EmptyState";
import { formatCents, formatDate } from "../../lib/format";
import { goalCurrent } from "../../lib/savings";

const LABELS = { initial: "Initial savings", deposit: "Added", withdrawal: "Withdrawn" };

export default function GoalHistoryModal({ goal, onClose }) {
  const entries = goal ? [...goal.entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt) : [];
  return (
    <Modal open={Boolean(goal)} onClose={onClose} title="Savings history" description={goal?.name}>
      {goal && (entries.length === 0 ? (
        <EmptyState icon={History} title="No activity yet" description="Money you add or withdraw will be listed here." className="py-8" />
      ) : (
        <>
          <ul className="divide-y divide-slate-200/70 dark:divide-navy-800">
            {entries.map((e) => {
              const out = e.type === "withdrawal";
              return (
                <li key={e.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{LABELS[e.type]}</p>
                    <p className="truncate text-xs text-navy-500 dark:text-navy-300">{formatDate(e.date)}{e.note ? ` · ${e.note}` : ""}</p>
                  </div>
                  <span className={`shrink-0 text-sm font-semibold tabular-nums ${out ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                    {out ? "−" : "+"}{formatCents(e.cents)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex justify-between border-t border-slate-200/70 pt-3 text-sm font-semibold dark:border-navy-800">
            <span>Current savings</span>
            <span className="tabular-nums">{formatCents(goalCurrent(goal))}</span>
          </p>
        </>
      ))}
    </Modal>
  );
}
