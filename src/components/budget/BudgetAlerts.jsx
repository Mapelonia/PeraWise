import { OctagonAlert, TriangleAlert } from "lucide-react";

export default function BudgetAlerts({ alerts, limit = Infinity, footer }) {
  if (!alerts.length) return null;
  const shown = alerts.slice(0, limit);
  return (
    <div role="status" aria-label="Budget alerts" className="space-y-2">
      {shown.map((a) => {
        const severe = a.level !== "warning";
        const Icon = severe ? OctagonAlert : TriangleAlert;
        return (
          <div
            key={a.id}
            className={`flex animate-fade-up items-start gap-3 rounded-2xl px-4 py-3 text-sm ${
              severe
                ? "bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-200"
                : "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200"
            }`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <strong>{a.name}</strong> {a.message}
            </p>
          </div>
        );
      })}
      {footer}
    </div>
  );
}
