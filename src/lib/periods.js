import { formatDate, isoToDate, toISODate } from "./format";
import { isValidISODate } from "./validation";

export const PERIOD_PRESETS = [
  { id: "current", label: "Current month" },
  { id: "previous", label: "Previous month" },
  { id: "custom", label: "Custom range" },
];

export const ANALYTICS_PRESETS = [
  { id: "current", label: "Current month" },
  { id: "previous", label: "Previous month" },
  { id: "last3", label: "Last 3 months" },
  { id: "last6", label: "Last 6 months" },
  { id: "year", label: "Current year" },
  { id: "custom", label: "Custom range" },
];

export const CHART_MONTHS = 6; // months shown on charts for the month presets
export const MAX_CHART_MONTHS = 60; // safety cap for very long custom ranges

const monthStart = (y, m) => toISODate(new Date(y, m, 1));
const monthEnd = (y, m) => toISODate(new Date(y, m + 1, 0));

export function monthRange(now = new Date(), offset = 0) {
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return [monthStart(d.getFullYear(), d.getMonth()), monthEnd(d.getFullYear(), d.getMonth())];
}

// Turns the user's selection into an inclusive ISO date range. Invalid custom ranges are reported, never guessed.
export function resolvePeriod(selection, now = new Date()) {
  const { preset, from, to } = selection;

  if (preset === "current" || preset === "previous") {
    const [start, end] = monthRange(now, preset === "previous" ? -1 : 0);
    const label = new Intl.DateTimeFormat("en-PH", { month: "long", year: "numeric" }).format(isoToDate(start));
    return { preset, valid: true, isMonth: true, start, end, label, error: null };
  }

  if (preset === "last3" || preset === "last6" || preset === "year") {
    const months = preset === "last3" ? 3 : preset === "last6" ? 6 : null;
    const start = months ? monthRange(now, -(months - 1))[0] : `${now.getFullYear()}-01-01`;
    const end = months ? monthRange(now, 0)[1] : `${now.getFullYear()}-12-31`;
    const label = preset === "year" ? String(now.getFullYear()) : `${formatDate(start)} – ${formatDate(end)}`;
    return { preset, valid: true, isMonth: false, start, end, label, error: null };
  }

  if (!from || !to) return invalid(preset, "Choose both a start and an end date.");
  if (!isValidISODate(from) || !isValidISODate(to)) return invalid(preset, "Enter valid dates.");
  if (from > to) return invalid(preset, "The start date must be on or before the end date.");
  return {
    preset,
    valid: true,
    isMonth: false,
    start: from,
    end: to,
    label: from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`,
    error: null,
  };
}

function invalid(preset, error) {
  return { preset, valid: false, isMonth: false, start: null, end: null, label: "Custom range", error };
}

// Range the monthly charts cover. Month presets show trailing months for context; custom shows exactly the range.
export function getChartRange(period) {
  if (!period.valid) return null;
  if (period.isMonth) {
    const end = isoToDate(period.end);
    const first = new Date(end.getFullYear(), end.getMonth() - (CHART_MONTHS - 1), 1);
    return { start: toISODate(first), end: period.end, truncated: false, description: `Last ${CHART_MONTHS} months up to ${period.label}` };
  }
  const s = isoToDate(period.start);
  const e = isoToDate(period.end);
  const months = (e.getFullYear() - s.getFullYear()) * 12 + e.getMonth() - s.getMonth() + 1;
  if (months > MAX_CHART_MONTHS) {
    const first = new Date(e.getFullYear(), e.getMonth() - (MAX_CHART_MONTHS - 1), 1);
    return { start: toISODate(first), end: period.end, truncated: true, description: `Last ${MAX_CHART_MONTHS} months of ${period.label}` };
  }
  return { start: period.start, end: period.end, truncated: false, description: period.label };
}

