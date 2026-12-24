import Card from "./Card";
import EmptyState from "./EmptyState";

// Renders `children` (a chart) when given; otherwise an empty state.
export default function ChartCard({ title, description, icon, emptyTitle, emptyDescription, className = "", chartClassName = "h-72", children }) {
  return (
    <Card className={`p-5 ${className}`}>
      <h2 className="text-base font-semibold">{title}</h2>
      {description && <p className="text-sm text-navy-500 dark:text-navy-300">{description}</p>}
      {children ? (
        <div className={`mt-4 ${chartClassName}`}>{children}</div>
      ) : (
        <div className="mt-4 min-h-[16rem] rounded-xl border border-dashed border-slate-200 dark:border-navy-700">
          <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} className="h-full min-h-[16rem]" />
        </div>
      )}
    </Card>
  );
}
