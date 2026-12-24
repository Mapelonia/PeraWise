import { FilterX, Search, X } from "lucide-react";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../../config/categories";
import { DATE_PRESETS, DEFAULT_FILTERS, SORT_OPTIONS, hasActiveFilters } from "../../lib/transactionFilters";
import Button from "../ui/Button";
import Card from "../ui/Card";

function Label({ text, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-navy-500 dark:text-navy-300">{text}</span>
      {children}
    </label>
  );
}

export default function TransactionFilters({ filters, onChange, lockedType = null }) {
  const set = (patch) => onChange({ ...filters, ...patch });
  const activeType = lockedType ?? filters.type;

  const setType = (type) => set({ type, category: "all" });

  const groups = [];
  if (activeType !== "expense") groups.push(["Income", INCOME_CATEGORIES]);
  if (activeType !== "income") groups.push(["Expense", EXPENSE_CATEGORIES]);

  const rangeInvalid = filters.datePreset === "custom" && filters.from && filters.to && filters.from > filters.to;

  return (
    <Card className="p-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-300" aria-hidden="true" />
        <input
          type="search"
          aria-label="Search transactions"
          placeholder="Search by description, category, method or amount"
          className="input pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
          value={filters.search}
          onChange={(e) => set({ search: e.target.value })}
        />
        {filters.search && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => set({ search: "" })}
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-navy-400 hover:bg-slate-100 dark:hover:bg-navy-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {!lockedType && (
          <Label text="Type">
            <select className="input" value={filters.type} onChange={(e) => setType(e.target.value)}>
              <option value="all">All types</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </select>
          </Label>
        )}
        <Label text="Category">
          <select className="input" value={filters.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="all">All categories</option>
            {groups.length === 1
              ? groups[0][1].map((c) => <option key={c.id} value={c.id}>{c.label}</option>)
              : groups.map(([name, list]) => (
                  <optgroup key={name} label={name}>
                    {list.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </optgroup>
                ))}
          </select>
        </Label>
        <Label text="Date">
          <select className="input" value={filters.datePreset} onChange={(e) => set({ datePreset: e.target.value })}>
            {DATE_PRESETS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
          </select>
        </Label>
        <Label text="Sort by">
          <select className="input" value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
            {SORT_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Label>
      </div>

      {filters.datePreset === "custom" && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
          <Label text="From">
            <input type="date" className="input" aria-invalid={rangeInvalid ? "true" : undefined} value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} />
          </Label>
          <Label text="To">
            <input type="date" className="input" aria-invalid={rangeInvalid ? "true" : undefined} value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} />
          </Label>
          {rangeInvalid && <p className="col-span-2 text-sm text-rose-600 dark:text-rose-400">The start date must be on or before the end date.</p>}
        </div>
      )}

      {hasActiveFilters(filters, lockedType) && (
        <div className="mt-3">
          <Button variant="ghost" size="sm" icon={FilterX} onClick={() => onChange({ ...DEFAULT_FILTERS })}>Clear filters</Button>
        </div>
      )}
    </Card>
  );
}
