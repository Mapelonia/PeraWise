import { useMemo, useState } from "react";
import { PiggyBank, Plus, TriangleAlert } from "lucide-react";
import PageHeader from "../components/ui/PageHeader";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import EmptyState from "../components/ui/EmptyState";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import GoalCard from "../components/savings/GoalCard";
import GoalForm from "../components/savings/GoalForm";
import EntryModal from "../components/savings/EntryModal";
import GoalHistoryModal from "../components/savings/GoalHistoryModal";
import SavingsOverview from "../components/savings/SavingsOverview";
import { useSavings } from "../context/SavingsContext";
import { useToast } from "../context/ToastContext";
import { formatCents, toISODate } from "../lib/format";
import { goalCurrent, summarizeSavings } from "../lib/savings";

const TABS = [{ id: "active", label: "Active" }, { id: "completed", label: "Completed" }];

export default function SavingsGoals() {
  const { goals, netWorth, savings, available, storageError, deleteGoal, setCompleted } = useSavings();
  const toast = useToast();
  const today = toISODate();

  const [tab, setTab] = useState("active");
  const [form, setForm] = useState({ open: false, goal: null });
  const [entry, setEntry] = useState({ open: false, mode: "deposit", goalId: null });
  const [historyId, setHistoryId] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [completing, setCompleting] = useState(null);

  const summary = useMemo(() => summarizeSavings(goals, today), [goals, today]);
  const lists = useMemo(() => ({
    active: goals.filter((g) => !g.completed).sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.name.localeCompare(b.name)),
    completed: goals.filter((g) => g.completed).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0)),
  }), [goals]);

  const byId = (id) => goals.find((g) => g.id === id) ?? null;
  const openAdd = () => setForm({ open: true, goal: null });
  const openEntry = (mode) => (g) => setEntry({ open: true, mode, goalId: g.id });

  const confirmDelete = () => {
    deleteGoal(deleting.id);
    toast.success("Goal deleted");
    setDeleting(null);
  };
  const confirmComplete = () => {
    setCompleted(completing.id, true);
    toast.success("Goal marked as completed");
    setCompleting(null);
    setTab("completed");
  };
  const complete = (g) => {
    if (goalCurrent(g) < g.targetCents) return setCompleting(g); // ask first when the target isn't reached
    setCompleted(g.id, true);
    toast.success("Goal marked as completed");
    setTab("completed");
  };
  const reopen = (g) => { setCompleted(g.id, false); toast.success("Goal reopened"); setTab("active"); };

  const shown = lists[tab];
  const deletingSaved = deleting ? goalCurrent(deleting) : 0;

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader title="Savings Goals" description="Save towards the things that matter." actions={<Button icon={Plus} onClick={openAdd}>New goal</Button>} />

      {storageError && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {storageError}
        </div>
      )}

      <SavingsOverview summary={summary} position={{ netWorth, savings, available }} />

      {goals.length === 0 ? (
        <Card>
          <EmptyState
            icon={PiggyBank}
            title="No savings goals yet"
            description="Start with something like an Emergency Fund, Laptop Fund, Travel Fund or Personal Savings."
            className="py-16"
            action={<Button icon={Plus} onClick={openAdd}>Create your first goal</Button>}
          />
        </Card>
      ) : (
        <>
          <div role="tablist" aria-label="Goal status" className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-navy-800">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-all duration-200 ${
                  tab === t.id ? "bg-white text-navy-900 shadow-sm dark:bg-navy-600 dark:text-white" : "text-navy-500 hover:text-navy-800 dark:text-navy-300 dark:hover:text-white"
                }`}>
                {t.label} ({lists[t.id].length})
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <Card>
              <EmptyState
                icon={PiggyBank}
                title={tab === "active" ? "No active goals" : "No completed goals yet"}
                description={tab === "active" ? "Create a new goal to keep saving." : "Goals you mark as completed will appear here."}
                className="py-14"
                action={tab === "active" ? <Button icon={Plus} onClick={openAdd}>New goal</Button> : null}
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {shown.map((g) => (
                <GoalCard key={g.id} goal={g} today={today}
                  onEdit={(x) => setForm({ open: true, goal: x })} onDelete={setDeleting}
                  onAdd={openEntry("deposit")} onWithdraw={openEntry("withdrawal")}
                  onHistory={(x) => setHistoryId(x.id)} onComplete={complete} onReopen={reopen} />
              ))}
            </div>
          )}
        </>
      )}

      <GoalForm key={form.goal?.id ?? "new"} open={form.open} goal={form.goal} onClose={() => setForm((f) => ({ ...f, open: false }))} />
      <EntryModal open={entry.open} mode={entry.mode} goal={byId(entry.goalId)} onClose={() => setEntry((e) => ({ ...e, open: false }))} />
      <GoalHistoryModal goal={byId(historyId)} onClose={() => setHistoryId(null)} />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete savings goal?"
        message={deleting && (
          <>
            <p><strong>{deleting.name}</strong> and its history will be permanently removed.</p>
            {deletingSaved > 0 && <p className="mt-1">The {formatCents(deletingSaved)} saved in it returns to your available balance.</p>}
          </>
        )}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={Boolean(completing)}
        variant="primary"
        title="Mark as completed?"
        confirmLabel="Mark completed"
        message={completing && <p><strong>{completing.name}</strong> has {formatCents(goalCurrent(completing))} of its {formatCents(completing.targetCents)} target. You can reopen it later.</p>}
        onConfirm={confirmComplete}
        onCancel={() => setCompleting(null)}
      />
    </div>
  );
}

