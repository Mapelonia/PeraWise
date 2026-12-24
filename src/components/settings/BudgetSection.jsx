import { useState } from "react";
import { PieChart } from "lucide-react";
import { DEFAULT_THRESHOLDS } from "../../lib/budget";
import { useSettings, validThresholds } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import Button from "../ui/Button";
import Switch from "../ui/Switch";
import { Row, Section } from "./Section";

export function BudgetSection() {
  const { budgetCarryOver, budgetWarningPct, budgetDangerPct, updateSettings } = useSettings();
  const toast = useToast();
  const [warning, setWarning] = useState(String(budgetWarningPct));
  const [danger, setDanger] = useState(String(budgetDangerPct));
  const [error, setError] = useState("");

  const save = (e) => {
    e.preventDefault();
    const w = Number(warning), d = Number(danger);
    if (warning.trim() === "" || danger.trim() === "" || !validThresholds(w, d)) {
      return setError("Use whole numbers: warning between 10 and 95, and a higher limit level up to 100.");
    }
    const r = updateSettings({ budgetWarningPct: w, budgetDangerPct: d });
    if (!r.ok) return setError(r.error);
    setError("");
    toast.success("Budget alert levels saved");
  };
  const reset = () => {
    updateSettings({ budgetWarningPct: DEFAULT_THRESHOLDS.warning, budgetDangerPct: DEFAULT_THRESHOLDS.danger });
    setWarning(String(DEFAULT_THRESHOLDS.warning)); setDanger(String(DEFAULT_THRESHOLDS.danger)); setError("");
    toast.success("Alert levels reset");
  };

  return (
    <Section icon={PieChart} title="Budget preferences" description="Control how monthly budgets behave.">
      <div className="divide-y divide-slate-200/70 dark:divide-navy-800">
        <Row title="Carry budget over to a new month" description="When a month begins, copy last month's limits into it. Turn off to start each month with no budget." htmlFor="carry-over">
          <Switch id="carry-over" checked={budgetCarryOver} label="Carry budget over to a new month"
            onChange={(v) => { updateSettings({ budgetCarryOver: v }); toast.success(v ? "Budgets will carry over" : "Each month will start without a budget"); }} />
        </Row>
        <div className="py-4 last:pb-0">
          <p className="font-medium">Alert levels</p>
          <p className="text-sm text-navy-500 dark:text-navy-300">Bars turn yellow at the warning level and red at the limit level.</p>
          <form onSubmit={save} noValidate className="mt-3 flex flex-wrap items-end gap-3">
            <label className="text-sm">
              <span className="mb-1 block font-medium">Warning (%)</span>
              <input inputMode="numeric" className="input w-28" aria-invalid={error ? "true" : undefined} value={warning} onChange={(e) => { setWarning(e.target.value); setError(""); }} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-medium">Limit level (%)</span>
              <input inputMode="numeric" className="input w-28" aria-invalid={error ? "true" : undefined} value={danger} onChange={(e) => { setDanger(e.target.value); setError(""); }} />
            </label>
            <Button type="submit">Save</Button>
            <Button variant="ghost" onClick={reset}>Reset to {DEFAULT_THRESHOLDS.warning}% / {DEFAULT_THRESHOLDS.danger}%</Button>
          </form>
          {error && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
        </div>
      </div>
    </Section>
  );
}
