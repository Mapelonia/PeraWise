import { useState } from "react";
import { Coins, Monitor, Moon, Sun, Wallet } from "lucide-react";
import { PAYMENT_METHODS } from "../../config/categories";
import { useSettings } from "../../context/SettingsContext";
import { useTheme } from "../../context/ThemeContext";
import { useToast } from "../../context/ToastContext";
import { formatCents } from "../../lib/format";
import { parseSignedAmountToCents } from "../../lib/validation";
import Button from "../ui/Button";
import { Row, Section } from "./Section";

const THEMES = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

export function AppearanceSection() {
  const { preference, setTheme } = useTheme();
  return (
    <Section icon={Sun} title="Appearance" description="Choose how PeraWise looks.">
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-navy-800 sm:max-w-sm">
        {THEMES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={preference === id}
            onClick={() => setTheme(id)}
            className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-200 ${
              preference === id ? "bg-white text-navy-900 shadow-sm dark:bg-navy-600 dark:text-white" : "text-navy-500 hover:text-navy-800 dark:text-navy-300 dark:hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-navy-500 dark:text-navy-300">System follows your device's light or dark setting.</p>
    </Section>
  );
}

function OpeningBalanceForm() {
  const { openingBalanceCents, setOpeningBalance } = useSettings();
  const toast = useToast();
  const [value, setValue] = useState(() => (openingBalanceCents / 100).toFixed(2));
  const [error, setError] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const cents = parseSignedAmountToCents(value);
    if (value.trim() === "" || cents === null) return setError("Enter a valid amount with up to 2 decimals (use 0 for none).");
    const result = setOpeningBalance(cents);
    if (!result.ok) return setError(result.error);
    setError("");
    setValue((cents / 100).toFixed(2));
    toast.success(`Opening balance set to ${formatCents(cents)}`);
  };

  return (
    <form onSubmit={submit} noValidate className="w-full sm:w-auto">
      <div className="flex gap-2">
        <div className="relative flex-1 sm:w-44">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-navy-400" aria-hidden="true">₱</span>
          <input id="opening-balance" aria-label="Opening balance" inputMode="decimal" autoComplete="off" className="input pl-8"
            aria-invalid={error ? "true" : undefined} aria-describedby={error ? "opening-balance-error" : undefined}
            value={value} onChange={(e) => { setValue(e.target.value); setError(""); }} />
        </div>
        <Button type="submit">Save</Button>
      </div>
      {error && <p id="opening-balance-error" role="alert" className="mt-1.5 text-sm text-rose-600 dark:text-rose-400">{error}</p>}
    </form>
  );
}

export function FinanceSection() {
  const { defaultPaymentMethod, updateSettings } = useSettings();
  const toast = useToast();
  return (
    <Section icon={Wallet} title="Money" description="Your starting point and defaults for new records.">
      <div className="divide-y divide-slate-200/70 dark:divide-navy-800">
        <Row title="Opening balance" description="The money you start with. It is added to income and expenses to get your balance.">
          <OpeningBalanceForm />
        </Row>
        <Row title="Default payment method" description="Pre-selected when you add a transaction or a recurring schedule." htmlFor="default-method">
          <select id="default-method" className="input sm:w-48" value={defaultPaymentMethod}
            onChange={(e) => { const r = updateSettings({ defaultPaymentMethod: e.target.value }); r.ok ? toast.success("Default payment method saved") : toast.error(r.error); }}>
            <option value="">None</option>
            {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </Row>
        <Row title="Currency" description="All amounts are shown in Philippine pesos.">
          <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium dark:bg-navy-800"><Coins className="h-4 w-4" aria-hidden="true" />₱ Philippine Peso (PHP)</span>
        </Row>
      </div>
    </Section>
  );
}
