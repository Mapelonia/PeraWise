import Card from "../ui/Card";

export function Section({ icon: Icon, title, description, children }) {
  return (
    <Card as="section" aria-labelledby={`sec-${title.replace(/\W+/g, "-").toLowerCase()}`} className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        {Icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <div>
          <h2 id={`sec-${title.replace(/\W+/g, "-").toLowerCase()}`} className="text-base font-semibold">{title}</h2>
          {description && <p className="text-sm text-navy-500 dark:text-navy-300">{description}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </Card>
  );
}

// A labelled setting on one row (stacks on mobile).
export function Row({ title, description, children, htmlFor }) {
  return (
    <div className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="sm:max-w-md">
        <label htmlFor={htmlFor} className="font-medium">{title}</label>
        {description && <p className="text-sm text-navy-500 dark:text-navy-300">{description}</p>}
      </div>
      <div className="sm:shrink-0">{children}</div>
    </div>
  );
}
