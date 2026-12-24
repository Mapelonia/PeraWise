import { useMemo, useState } from "react";
import { CalendarClock, Plus, Repeat, TriangleAlert } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import EmptyState from "../components/ui/EmptyState";
import StatCard from "../components/ui/StatCard";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import RuleCard from "../components/recurring/RuleCard";
import RuleForm from "../components/recurring/RuleForm";
import { CategoryIcon } from "../components/transactions/TransactionRow";
import { useRecurring } from "../context/RecurringContext";
import { useToast } from "../context/ToastContext";
import { formatCents, formatDate } from "../lib/format";
import { ruleState, upcomingOccurrences } from "../lib/recurring";

const UPCOMING_DAYS = 60;

export default function Recurring() {
  const { rules, today, storageError, deleteRule, setStatus } = useRecurring();
  const toast = useToast();
  const [form, setForm] = useState({ open: false, rule: null });
  const [deleting, setDeleting] = useState(null);

  const upcoming = useMemo(() => upcomingOccurrences(rules, today, UPCOMING_DAYS, 30), [rules, today]);
  const next30 = useMemo(() => upcomingOccurrences(rules, today, 30, 1000).reduce((a, u) => { a[u.rule.type] += u.rule.amountCents; return a; }, { income: 0, expense: 0 }), [rules, today]);
  const counts = useMemo(() => rules.reduce((a, r) => { a[ruleState(r, today)]++; return a; }, { active: 0, paused: 0, ended: 0 }), [rules, today]);

  const toggle = (r) => {
    const pausing = r.status === "active";
    setStatus(r.id, pausing ? "paused" : "active");
    toast.success(pausing ? "Paused. Nothing will be recorded until you resume." : "Resumed. Missed dates while paused are skipped.");
  };

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader title="Recurring" description="Subscriptions, allowance, bills and other repeating money." actions={<Button icon={Plus} onClick={() => setForm({ open: true, rule: null })}>New recurring</Button>} />

      {storageError && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {storageError}
        </div>
      )}

      <section aria-label="Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard title="Active schedules" value={counts.active} icon={Repeat} accent="emerald" hint={counts.paused ? `${counts.paused} paused` : "None paused"} />
        <StatCard title="Expected income, next 30 days" value={formatCents(next30.income)} icon={CalendarClock} accent="emerald" hint="Scheduled, not yet recorded" />
        <StatCard title="Expected expenses, next 30 days" value={formatCents(next30.expense)} icon={CalendarClock} accent="rose" hint="Scheduled, not yet recorded" />
      </section>

      {rules.length === 0 ? (
        <Card>
          <EmptyState icon={Repeat} title="No recurring transactions yet" description="Set up a subscription, allowance or bill once, and it is recorded for you every time it is due."
            className="py-16" action={<Button icon={Plus} onClick={() => setForm({ open: true, rule: null })}>Create your first schedule</Button>} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rules.map((r) => <RuleCard key={r.id} rule={r} today={today} onEdit={(x) => setForm({ open: true, rule: x })} onDelete={setDeleting} onToggle={toggle} />)}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="px-5 pb-3 pt-5">
          <h2 className="text-base font-semibold">Upcoming Transactions</h2>
          <p className="text-sm text-navy-500 dark:text-navy-300">Next {UPCOMING_DAYS} days. They count toward your balance only when their date arrives.</p>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState icon={CalendarClock} title="Nothing upcoming" description={rules.some((r) => r.status === "active") ? `No scheduled transactions in the next ${UPCOMING_DAYS} days.` : "Active schedules will appear here."} className="border-t border-slate-200/70 py-10 dark:border-navy-800" />
        ) : (
          <ul className="divide-y divide-slate-200/70 border-t border-slate-200/70 dark:divide-navy-800 dark:border-navy-800">
            {upcoming.map(({ rule, date }) => (
              <li key={`${rule.id}-${date}`} className="flex items-center gap-3 px-5 py-3">
                <CategoryIcon type={rule.type} category={rule.category} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{rule.name}</span>
                  <span className="block text-xs text-navy-500 dark:text-navy-300">{formatDate(date, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}</span>
                </span>
                <span className={`text-sm font-semibold tabular-nums ${rule.type === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                  {rule.type === "income" ? "+" : "−"}{formatCents(rule.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <RuleForm key={form.rule?.id ?? "new"} open={form.open} rule={form.rule} onClose={() => setForm((f) => ({ ...f, open: false }))} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete recurring schedule?"
        message={deleting && (
          <>
            <p><strong>{deleting.name}</strong> will stop recording transactions.</p>
            <p className="mt-1">Transactions it already recorded stay in your history.</p>
          </>
        )}
        onConfirm={() => { deleteRule(deleting.id); setDeleting(null); toast.success("Schedule deleted"); }}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
