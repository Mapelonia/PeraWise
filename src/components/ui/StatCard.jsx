import Card from "./Card";

const ACCENTS = {
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
  navy: "bg-navy-50 text-navy-700 dark:bg-navy-800 dark:text-navy-200",
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400",
};

export default function StatCard({ title, value, hint, icon: Icon, accent = "navy", featured = false, valueClassName = "", className = "", children }) {
  if (featured) {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 p-6 text-white shadow-card transition-all duration-300 hover:-translate-y-0.5 hover:shadow-card-hover dark:border dark:border-navy-700 ${className}`}
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-500/20 blur-2xl" aria-hidden="true" />
        <div className="relative flex items-center justify-between">
          <p className="text-sm font-medium text-navy-200">{title}</p>
          {Icon && (
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-emerald-400">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
          )}
        </div>
        <p className={`relative mt-4 break-words text-3xl font-bold tracking-tight tabular-nums sm:text-4xl ${valueClassName}`}>{value}</p>
        {hint && <div className="relative mt-1 text-sm text-navy-300">{hint}</div>}
        {children}
      </div>
    );
  }

  return (
    <Card hover className={`p-5 ${className}`}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-navy-500 dark:text-navy-300">{title}</p>
        {Icon && (
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${ACCENTS[accent]}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>
      <p className={`mt-3 break-words text-2xl font-bold tracking-tight tabular-nums ${valueClassName}`}>{value}</p>
      {hint && <div className="mt-1 text-sm text-navy-400 dark:text-navy-300">{hint}</div>}
      {children}
    </Card>
  );
}
