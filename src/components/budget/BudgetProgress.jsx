import { LEVELS } from "./levels";

export default function BudgetProgress({ status, label, className = "" }) {
  const level = LEVELS[status.level];
  const width = !status.hasLimit ? 0 : status.limit <= 0 ? (status.spent > 0 ? 100 : 0) : Math.min(100, (status.spent / status.limit) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      aria-valuetext={status.percent === null ? level.label : `${status.percent}% used, ${level.label}`}
      className={`h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800 ${className}`}
    >
      <div className={`h-full rounded-full transition-all duration-700 ease-out ${level.bar}`} style={{ width: `${width}%` }} />
    </div>
  );
}
