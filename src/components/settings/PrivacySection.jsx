import { useEffect, useState } from "react";
import { HardDrive, Lock } from "lucide-react";
import { useBudgets } from "../../context/BudgetContext";
import { useRecurring } from "../../context/RecurringContext";
import { useSavings } from "../../context/SavingsContext";
import { useTransactions } from "../../context/TransactionsContext";
import Button from "../ui/Button";
import { Section } from "./Section";

const fmtBytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export function PrivacySection() {
  const { transactions } = useTransactions();
  const { goals } = useSavings();
  const { rules } = useRecurring();
  const { months } = useBudgets();
  const [info, setInfo] = useState({ usage: null, persisted: null });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [est, persisted] = await Promise.all([navigator.storage?.estimate?.(), navigator.storage?.persisted?.()]);
        if (!cancelled) setInfo({ usage: est?.usage ?? null, persisted: persisted ?? null });
      } catch { /* not supported */ }
    })();
    return () => { cancelled = true; };
  }, []);

  const requestPersist = async () => {
    try {
      const persisted = Boolean(await navigator.storage.persist());
      setInfo((i) => ({ ...i, persisted }));
    } catch { /* not supported */ }
  };

  return (
    <Section icon={Lock} title="Privacy and storage" description="Where your data lives and how it is protected.">
      <ul className="space-y-2 text-sm text-navy-600 dark:text-navy-200">
        <li>Your data is stored only in this browser, on this device. PeraWise has no server and sends nothing over the network.</li>
        <li>Browser storage isn't encrypted. Anyone who can open this browser profile can read it, so don't use PeraWise on a shared account. Backups can be passphrase-protected.</li>
        <li>Clearing site data or switching browsers removes your records. Download a backup regularly.</li>
      </ul>
      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[["Transactions", transactions.length], ["Savings goals", goals.length], ["Recurring", rules.length], ["Budget months", Object.keys(months).length]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-navy-800/60"><dt className="text-xs text-navy-500 dark:text-navy-300">{k}</dt><dd className="text-lg font-bold tabular-nums">{v.toLocaleString()}</dd></div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-navy-500 dark:text-navy-300">
        <HardDrive className="h-4 w-4" aria-hidden="true" />
        <span>{info.usage !== null ? `Browser storage used: ${fmtBytes(info.usage)}.` : "Storage usage isn't available in this browser."}</span>
        {info.persisted === false && <Button size="sm" variant="secondary" onClick={requestPersist}>Ask browser to keep my data</Button>}
        {info.persisted === true && <span className="font-medium text-emerald-600 dark:text-emerald-400">Protected from automatic cleanup.</span>}
      </div>
    </Section>
  );
}
