export default function GoalProgress({ status, completed = false, label, className = "" }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(status.barPercent)}
      aria-valuetext={status.percent === null ? undefined : `${status.percent}% saved`}
      className={`h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-navy-800 ${className}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-700 ease-out ${completed || status.reached ? "bg-emerald-500" : "bg-gradient-to-r from-emerald-400 to-emerald-500"}`}
        style={{ width: `${status.barPercent}%` }}
      />
    </div>
  );
}
