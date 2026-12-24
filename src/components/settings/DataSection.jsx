import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, DatabaseBackup, Download, FileUp, ShieldAlert, Upload } from "lucide-react";
import { useBudgets } from "../../context/BudgetContext";
import { useCategories } from "../../context/CategoriesContext";
import { useRecurring } from "../../context/RecurringContext";
import { useSavings } from "../../context/SavingsContext";
import { useSettings } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import { useTransactions } from "../../context/TransactionsContext";
import { buildAnalytics } from "../../lib/analytics";
import {
  BackupError, backupFileName, buildBackupData, clearFinancialData, createBackup, readBackup, setFlash, validateBackupData, writeStores,
} from "../../lib/backup";
import { CsvError } from "../../lib/csv";
import { formatCents, formatDate, toISODate } from "../../lib/format";
import { ANALYTICS_PRESETS, resolvePeriod } from "../../lib/periods";
import { downloadText, runtime } from "../../lib/runtime";
import { MAX_IMPORT_BYTES, buildTransactionsCsv, parseTransactionsCsv, transactionsCsvFileName } from "../../lib/transactionsCsv";
import ExportButtons from "../analytics/ExportButtons";
import PeriodSelector from "../dashboard/PeriodSelector";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { Row, Section } from "./Section";

const LAST_BACKUP_KEY = "perawise-last-backup";
const MAX_RESTORE_BYTES = 25 * 1024 * 1024;
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const Notice = ({ tone = "info", children }) => (
  <p role={tone === "error" ? "alert" : undefined} className={`rounded-xl px-4 py-3 text-sm ${
    tone === "error" ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
    : tone === "warn" ? "bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
    : "bg-slate-50 text-navy-600 dark:bg-navy-800/60 dark:text-navy-200"}`}>{children}</p>
);
const Chip = ({ label, value, tone }) => (
  <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-navy-800/60">
    <dt className="text-xs text-navy-500 dark:text-navy-300">{label}</dt>
    <dd className={`text-lg font-bold tabular-nums ${tone ?? ""}`}>{value}</dd>
  </div>
);

// ---------- CSV import ----------
function ImportDialog({ file, onClose }) {
  const { transactions, importTransactions } = useTransactions();
  const { defaultPaymentMethod } = useSettings();
  const toast = useToast();
  const [state, setState] = useState({ status: "loading" });
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const busy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (file.size > MAX_IMPORT_BYTES) throw new CsvError("This file is larger than 5 MB. Split it into smaller files.");
        const text = await file.text();
        const result = parseTransactionsCsv(text, { existing: transactions, defaultMethod: defaultPaymentMethod });
        if (!cancelled) setState({ status: "ready", result });
      } catch (e) {
        if (!cancelled) setState({ status: "error", message: e instanceof CsvError ? e.message : "This file could not be read." });
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const result = state.result;
  const toImport = useMemo(() => (result ? result.rows.filter((r) => r.status === "new" || (!skipDuplicates && r.status === "duplicate")) : []), [result, skipDuplicates]);
  const errors = result?.rows.filter((r) => r.status === "error") ?? [];

  const confirm = () => {
    if (busy.current || !toImport.length) return;
    busy.current = true;
    const r = importTransactions(toImport.map((x) => x.data));
    if (!r.ok) { busy.current = false; toast.error(r.error); return; }
    toast.success(`Imported ${plural(r.added, "transaction")}`);
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Import transactions" description={file.name}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button icon={Upload} disabled={state.status !== "ready" || toImport.length === 0} onClick={confirm}>
          {toImport.length ? `Import ${plural(toImport.length, "transaction")}` : "Nothing to import"}
        </Button>
      </>}>
      {state.status === "loading" && <p role="status" aria-busy="true" className="py-8 text-center text-sm text-navy-500 dark:text-navy-300">Checking your file…</p>}
      {state.status === "error" && <Notice tone="error">{state.message}</Notice>}
      {state.status === "ready" && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Chip label="Ready to import" value={result.summary.newCount} tone="text-emerald-600 dark:text-emerald-400" />
            <Chip label="Already saved" value={result.summary.duplicates} />
            <Chip label="Rows with errors" value={result.summary.errors} tone={result.summary.errors ? "text-rose-600 dark:text-rose-400" : ""} />
            <Chip label="Adjusted" value={result.summary.warnings} />
          </dl>
          {result.summary.duplicates > 0 && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-emerald-500" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
              <span>Skip the {plural(result.summary.duplicates, "transaction")} that match records you already have (same date, type, amount, category and description).</span>
            </label>
          )}
          {errors.length > 0 && (
            <div>
              <p className="mb-1 text-sm font-medium">Rows that will be skipped</p>
              <ul className="max-h-40 space-y-1 overflow-y-auto rounded-xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-500/10 dark:text-rose-200">
                {errors.slice(0, 10).map((r) => <li key={r.line}>Row {r.line}: {r.error}</li>)}
                {errors.length > 10 && <li>…and {errors.length - 10} more.</li>}
              </ul>
            </div>
          )}
          {result.summary.warnings > 0 && <Notice tone="warn">{plural(result.summary.warnings, "row")} had a missing or unknown category or payment method and were filled with a default. You can edit them after importing.</Notice>}
        </div>
      )}
    </Modal>
  );
}

// ---------- Backup (download) ----------
function BackupDialog({ buildData, onClose, onDone }) {
  const toast = useToast();
  const [pass, setPass] = useState("");
  const [confirmPass, setConfirmPass] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (pass && pass.length < 8) return setError("Use at least 8 characters for the passphrase, or leave it empty for an unencrypted backup.");
    if (pass !== confirmPass) return setError("The passphrases don't match.");
    setBusy(true);
    try {
      const text = await createBackup(buildData(), { passphrase: pass });
      downloadText(backupFileName(Boolean(pass)), text, "application/json");
      try { localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString()); } catch { /* ignore */ }
      toast.success(pass ? "Encrypted backup downloaded" : "Backup downloaded");
      onDone?.();
      onClose();
    } catch (err) {
      setBusy(false);
      setError("Could not create the backup. " + (err?.message ?? ""));
    }
  };

  return (
    <Modal open onClose={onClose} title="Download a backup" description="Saves all your data to a file you keep."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="backup-form" icon={Download} disabled={busy}>{busy ? "Preparing…" : "Download backup"}</Button></>}>
      <form id="backup-form" onSubmit={submit} noValidate className="space-y-4">
        <Notice>Optional: protect the file with a passphrase. It is encrypted on your device and can't be opened without it. If you forget it, the backup can't be recovered.</Notice>
        <label className="block text-sm"><span className="mb-1 block font-medium">Passphrase (optional)</span>
          <input data-autofocus type="password" autoComplete="new-password" className="input" value={pass} onChange={(e) => { setPass(e.target.value); setError(""); }} />
        </label>
        {pass && (
          <label className="block text-sm"><span className="mb-1 block font-medium">Repeat passphrase</span>
            <input type="password" autoComplete="new-password" className="input" aria-invalid={error ? "true" : undefined} value={confirmPass} onChange={(e) => { setConfirmPass(e.target.value); setError(""); }} />
          </label>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </form>
    </Modal>
  );
}

// ---------- Restore ----------
function RestoreDialog({ file, onClose, onBackupFirst }) {
  const toast = useToast();
  const [state, setState] = useState({ status: "loading" });
  const [text, setText] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const working = useRef(false);

  const inspect = async (raw, passphrase = "") => {
    try {
      const out = await readBackup(raw, { passphrase });
      if (out.needsPassphrase) return setState({ status: "passphrase" });
      const { stores, summary } = validateBackupData(out.data);
      setState({ status: "ready", stores, summary, exportedAt: out.exportedAt });
    } catch (e) {
      const message = e instanceof BackupError ? e.message : "This file could not be read as a backup.";
      setState((s) => (s.status === "passphrase" ? { status: "passphrase", error: message } : { status: "error", message }));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (file.size > MAX_RESTORE_BYTES) return setState({ status: "error", message: "The file is too large to be a PeraWise backup." });
      const raw = await file.text();
      if (cancelled) return;
      setText(raw);
      await inspect(raw);
    })().catch(() => !cancelled && setState({ status: "error", message: "The file could not be read." }));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const unlock = (e) => { e.preventDefault(); if (busy || !pass) return; setBusy(true); inspect(text, pass); };

  const restore = () => {
    if (working.current || state.status !== "ready") return;
    working.current = true;
    try {
      writeStores(state.stores);
      setFlash("Backup restored. Your data has been replaced.");
      runtime.reload();
    } catch (e) {
      working.current = false;
      toast.error(e instanceof BackupError ? e.message : "Could not restore the backup.");
    }
  };

  const s = state.summary;
  return (
    <Modal open onClose={onClose} title="Restore from backup" description={file.name}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        {state.status === "passphrase" && <Button type="submit" form="unlock-form" disabled={busy || !pass}>{busy ? "Unlocking…" : "Unlock"}</Button>}
        {state.status === "ready" && <Button variant="danger" onClick={restore}>Replace my data</Button>}
      </>}>
      {state.status === "loading" && <p role="status" aria-busy="true" className="py-8 text-center text-sm text-navy-500 dark:text-navy-300">Checking your backup…</p>}
      {state.status === "error" && <Notice tone="error">{state.message}</Notice>}
      {state.status === "passphrase" && (
        <form id="unlock-form" onSubmit={unlock} noValidate className="space-y-3">
          <Notice>This backup is encrypted. Enter its passphrase to continue.</Notice>
          <label className="block text-sm"><span className="mb-1 block font-medium">Passphrase</span>
            <input data-autofocus type="password" autoComplete="off" className="input" aria-invalid={state.error ? "true" : undefined} value={pass} onChange={(e) => setPass(e.target.value)} />
          </label>
          {state.error && <Notice tone="error">{state.error}</Notice>}
        </form>
      )}
      {state.status === "ready" && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Chip label="Transactions" value={s.transactions.toLocaleString()} />
            <Chip label="Savings goals" value={s.goals} />
            <Chip label="Recurring" value={s.rules} />
            <Chip label="Budget months" value={s.budgetMonths} />
            <Chip label="Custom categories" value={s.customCategories} />
            <Chip label="Opening balance" value={formatCents(s.openingBalanceCents)} />
          </dl>
          {state.exportedAt && <p className="text-xs text-navy-500 dark:text-navy-300">Backup created {new Date(state.exportedAt).toLocaleString() === "Invalid Date" ? state.exportedAt : new Date(state.exportedAt).toLocaleString()}</p>}
          {s.skipped > 0 && <Notice tone="warn">{plural(s.skipped, "record")} in the file were invalid and will be left out.</Notice>}
          <Notice tone="warn">
            <span className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Restoring replaces everything currently in PeraWise. This can't be undone. <button type="button" className="font-medium underline" onClick={onBackupFirst}>Download a backup of your current data first</button>.</span></span>
          </Notice>
        </div>
      )}
    </Modal>
  );
}

// ---------- Delete everything ----------
function DeleteAllDialog({ onClose, onBackupFirst }) {
  const [typed, setTyped] = useState("");
  const done = useRef(false);
  const ok = typed.trim() === "DELETE";
  const run = () => {
    if (!ok || done.current) return;
    done.current = true;
    clearFinancialData();
    setFlash("All financial data was deleted.");
    runtime.reload();
  };
  return (
    <Modal open onClose={onClose} title="Delete all financial data?" size="sm"
      footer={<><Button variant="secondary" onClick={onClose} data-autofocus>Cancel</Button><Button variant="danger" disabled={!ok} onClick={run}>Delete everything</Button></>}>
      <div className="space-y-3 text-sm">
        <Notice tone="error">This permanently deletes all transactions, budgets, savings goals, recurring schedules and your opening balance. It can't be undone. Your theme, categories and preferences are kept.</Notice>
        <p><button type="button" className="font-medium text-emerald-600 underline dark:text-emerald-400" onClick={onBackupFirst}>Download a backup first</button> if you might want this data later.</p>
        <label className="block"><span className="mb-1 block font-medium">Type DELETE to confirm</span>
          <input className="input" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </label>
      </div>
    </Modal>
  );
}

// ---------- Report export ----------
function ReportExport() {
  const { transactions } = useTransactions();
  const { months } = useBudgets();
  const { goals } = useSavings();
  const [selection, setSelection] = useState({ preset: "current", from: "", to: "" });
  const period = useMemo(() => resolvePeriod(selection), [selection]);
  const report = useMemo(() => buildAnalytics({ transactions, months, goals, period, todayISO: toISODate() }), [transactions, months, goals, period]);
  return (
    <div className="space-y-3">
      <PeriodSelector value={selection} onChange={setSelection} error={period.error} presets={ANALYTICS_PRESETS} />
      <ExportButtons report={report} />
    </div>
  );
}

export function DataSection() {
  const { transactions } = useTransactions();
  const { months } = useBudgets();
  const { goals } = useSavings();
  const { rules } = useRecurring();
  const { config } = useCategories();
  const settings = useSettings();
  const toast = useToast();
  const importInput = useRef(null);
  const restoreInput = useRef(null);
  const [dialog, setDialog] = useState(null); // { kind, file? }
  const [lastBackup, setLastBackup] = useState(() => { try { return localStorage.getItem(LAST_BACKUP_KEY); } catch { return null; } });

  const buildData = () => buildBackupData({
    settings, categories: config, transactions, budgets: months, savings: goals, recurring: rules,
  });

  const exportCsv = () => {
    downloadText(transactionsCsvFileName(), buildTransactionsCsv(transactions), "text/csv;charset=utf-8");
    toast.success(`Exported ${plural(transactions.length, "transaction")}`);
  };
  const pick = (kind) => (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) setDialog({ kind, file });
  };
  const close = () => setDialog(null);

  return (
    <Section icon={DatabaseBackup} title="Data management" description="Export, import, back up and restore your data.">
      <div className="divide-y divide-slate-200/70 dark:divide-navy-800">
        <Row title="Transactions (CSV)" description={`Export all ${plural(transactions.length, "transaction")} to a spreadsheet file, or import transactions from one.`}>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Download} disabled={transactions.length === 0} onClick={exportCsv}>Export CSV</Button>
            <Button variant="secondary" icon={FileUp} onClick={() => importInput.current?.click()}>Import CSV</Button>
            <input ref={importInput} type="file" accept=".csv,text/csv" className="hidden" aria-label="Choose a CSV file to import" onChange={pick("import")} />
          </div>
        </Row>
        <div className="py-4">
          <p className="font-medium">Financial reports</p>
          <p className="mb-3 text-sm text-navy-500 dark:text-navy-300">Download a summary with insights, budgets and savings for any period.</p>
          <ReportExport />
        </div>
        <Row title="Backup and restore" description={lastBackup ? `Last backup: ${formatDate(toISODate(new Date(lastBackup)))}.` : "You haven't made a backup yet."}>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Download} onClick={() => setDialog({ kind: "backup" })}>Download backup</Button>
            <Button variant="secondary" icon={Upload} onClick={() => restoreInput.current?.click()}>Restore backup</Button>
            <input ref={restoreInput} type="file" accept=".json,application/json" className="hidden" aria-label="Choose a backup file to restore" onChange={pick("restore")} />
          </div>
        </Row>
        <Row title="Delete all financial data" description="Permanently remove every transaction, budget, goal and schedule.">
          <Button variant="danger" icon={ShieldAlert} onClick={() => setDialog({ kind: "delete" })}>Delete all data</Button>
        </Row>
      </div>

      {dialog?.kind === "import" && <ImportDialog file={dialog.file} onClose={close} />}
      {dialog?.kind === "backup" && <BackupDialog buildData={buildData} onClose={close} onDone={() => setLastBackup(localStorage.getItem(LAST_BACKUP_KEY))} />}
      {dialog?.kind === "restore" && <RestoreDialog file={dialog.file} onClose={close} onBackupFirst={() => setDialog({ kind: "backup" })} />}
      {dialog?.kind === "delete" && <DeleteAllDialog onClose={close} onBackupFirst={() => setDialog({ kind: "backup" })} />}
    </Section>
  );
}
