import { useRef, useState } from "react";
import { GOAL_SUGGESTIONS, MAX_DESCRIPTION, MAX_NAME, validateGoalInput } from "../../lib/savings";
import { formatCents, toISODate } from "../../lib/format";
import { useSavings } from "../../context/SavingsContext";
import { useToast } from "../../context/ToastContext";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Field from "../ui/Field";
import MoneyInput from "../ui/MoneyInput";

const FORM_ID = "goal-form";

function Body({ goal, onClose }) {
  const { available, createGoal, updateGoal } = useSavings();
  const toast = useToast();
  const isEdit = Boolean(goal);
  const [values, setValues] = useState({
    name: goal?.name ?? "",
    target: goal ? (goal.targetCents / 100).toFixed(2) : "",
    targetDate: goal?.targetDate ?? "",
    initial: "",
    description: goal?.description ?? "",
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const submitted = useRef(false);
  const formRef = useRef(null);

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
    setFormError("");
  };

  const submit = (e) => {
    e.preventDefault();
    if (submitted.current) return;
    const { errors: found, data } = validateGoalInput(values, { isEdit, originalDate: goal?.targetDate, availableCents: available });
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    submitted.current = true;
    const result = isEdit ? updateGoal(goal.id, data) : createGoal(data);
    if (!result.ok) {
      submitted.current = false;
      setFormError(result.error);
      return;
    }
    toast.success(isEdit ? "Goal updated" : "Goal created");
    onClose();
  };

  return (
    <form id={FORM_ID} ref={formRef} onSubmit={submit} noValidate className="space-y-4">
      <Field label="Goal name" required error={errors.name}>
        {(p) => <input {...p} data-autofocus className="input" maxLength={MAX_NAME} placeholder="e.g. Emergency Fund" value={values.name} onChange={(e) => set("name", e.target.value)} />}
      </Field>
      {!isEdit && (
        <div className="-mt-2 flex flex-wrap gap-2" aria-label="Suggested goals">
          {GOAL_SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => set("name", s)}
              className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-navy-600 transition-colors hover:border-emerald-500 hover:text-emerald-600 dark:border-navy-700 dark:text-navy-200 dark:hover:text-emerald-400">
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Target amount" required error={errors.target}>
          {(p) => <MoneyInput {...p} value={values.target} onChange={(v) => set("target", v)} />}
        </Field>
        <Field label="Target date" required error={errors.targetDate}>
          {(p) => <input {...p} type="date" className="input" min={isEdit ? undefined : toISODate()} max="2100-12-31" value={values.targetDate} onChange={(e) => set("targetDate", e.target.value)} />}
        </Field>
      </div>

      {!isEdit && (
        <Field
          label="Initial savings"
          error={errors.initial}
          hint={`Optional · moved from your available balance (${formatCents(Math.max(0, available))})`}
        >
          {(p) => <MoneyInput {...p} value={values.initial} onChange={(v) => set("initial", v)} />}
        </Field>
      )}

      <Field label="Description" error={errors.description} hint={`Optional · ${values.description.length}/${MAX_DESCRIPTION}`}>
        {(p) => <textarea {...p} rows={2} className="input resize-none" maxLength={MAX_DESCRIPTION} placeholder="What are you saving for?" value={values.description} onChange={(e) => set("description", e.target.value)} />}
      </Field>

      {formError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{formError}</p>}
    </form>
  );
}

export default function GoalForm({ open, goal = null, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? "Edit savings goal" : "New savings goal"}
      description={goal ? "To change how much is saved, add or withdraw money." : "Set a target and start saving towards it."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form={FORM_ID}>{goal ? "Save changes" : "Create goal"}</Button>
        </>
      }
    >
      <Body goal={goal} onClose={onClose} />
    </Modal>
  );
}
