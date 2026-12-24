// Visual treatment per budget level. Green below 70%, yellow 70% to below 90%, red from 90%.
export const LEVELS = {
  none: { bar: "bg-slate-300 dark:bg-navy-600", text: "text-navy-500 dark:text-navy-300", chip: "bg-slate-100 text-navy-600 dark:bg-navy-800 dark:text-navy-200", label: "No budget" },
  ok: { bar: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400", chip: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400", label: "On track" },
  warning: { bar: "bg-amber-400", text: "text-amber-600 dark:text-amber-400", chip: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300", label: "Approaching limit" },
  danger: { bar: "bg-rose-500", text: "text-rose-600 dark:text-rose-400", chip: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300", label: "Near limit" },
  over: { bar: "bg-rose-500", text: "text-rose-600 dark:text-rose-400", chip: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300", label: "Over budget" },
};
