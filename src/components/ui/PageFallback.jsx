export default function PageFallback() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading page" className="space-y-4">
      <div className="h-8 w-48 animate-pulse rounded-xl bg-slate-200 dark:bg-navy-800" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="card h-28 animate-pulse" />)}
      </div>
      <div className="card h-64 animate-pulse" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
