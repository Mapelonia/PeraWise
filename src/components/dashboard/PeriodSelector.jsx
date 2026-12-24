import { CalendarRange } from "lucide-react";
import { PERIOD_PRESETS, monthRange } from "../../lib/periods";

export default function PeriodSelector({ value, onChange, error, presets = PERIOD_PRESETS }) {
  const choose = (preset) => {
    if (preset === "custom" && !value.from && !value.to) {
      const [from, to] = monthRange();
      onChange({ preset, from, to });
    } else onChange({ ...value, preset });
  };

  return (
    <div className="flex flex-col gap-3 sm:items-end">
      <div role="radiogroup" aria-label="Date range" className="flex w-full flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-navy-800 sm:w-auto">
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={value.preset === p.id}
            onClick={() => choose(p.id)}
            className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-200 sm:flex-none ${
              value.preset === p.id
                ? "bg-white text-navy-900 shadow-sm dark:bg-navy-600 dark:text-white"
                : "text-navy-500 hover:text-navy-800 dark:text-navy-300 dark:hover:text-white"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {value.preset === "custom" && (
        <div className="flex animate-fade-in flex-wrap items-center gap-2">
          <CalendarRange className="hidden h-4 w-4 text-navy-400 sm:block" aria-hidden="true" />
          <input type="date" aria-label="From date" className="input !w-auto" aria-invalid={error ? "true" : undefined} min="1900-01-01" max={value.to || "2100-12-31"} value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })} />
          <span className="text-sm text-navy-400">to</span>
          <input type="date" aria-label="To date" className="input !w-auto" aria-invalid={error ? "true" : undefined} min={value.from || "1900-01-01"} max="2100-12-31" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })} />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}

