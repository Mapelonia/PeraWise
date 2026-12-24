import { useRef, useState } from "react";
import { goalCurrent, validateEntryInput } from "../../lib/savings";
import { formatCents, toISODate } from "../../lib/format";
import { useSavings } from "../../context/SavingsContext";
import { useToast } from "../../context/ToastContext";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Field from "../ui/Field";
import MoneyInput from "../ui/MoneyInput";

const FORM_ID = "entry-form";

function Body({ goal, mode, onClose }) {
  const { available, addContribution, withdraw } = useSavings();
  const toast = useToast();
  const isDeposit = mode === "deposit";
  const maxCents = isDeposit ? available : goalCurrent(goal);
  const [values, setValues] = useState({ amount: "", date: toISODate(), note: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const submitted = useRef(false);

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
    setFormError("");
  };

  const submit = (e) => {
    e.preventDefault();
    if (submitted.current) return;
    const { errors: found, data } = validateEntryInput(values, { mode, maxCents });
    setErrors(found);
    if (Object.keys(found).length) return;
    submitted.current = true;
    const result = (isDeposit ? addContribution : withdraw)(goal.id, data);
    if (!result.ok) {
      submitted.current = false;
      setFormError(result.error);
      return;
    }
    toast.success(isDeposit ? `Added ${formatCents(data.cents)} to ${goal.name}` : `Withdrew ${formatCents(data.cents)} from ${goal.name}`);
    onClose();
  };

  return (
    <form id={FORM_ID} onSubmit={submit} noValidate className="space-y-4">
      <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-navy-600 dark:bg-navy-800/60 dark:text-navy-200">
        {isDeposit
          ? <>This moves money from your available balance (<strong>{formatCents(Math.max(0, available))}</strong>) into this goal. It is a transfer, not an expense.</>
          : <>This moves money from this goal (<strong>{formatCents(maxCents)}</strong> saved) back to your available balance. It is a transfer, not income.</>}
      </p>
      <Field label="Amount" required error={errors.amount}>
        {(p) => <MoneyInput {...p} data-autofocus value={values.amount} onChange={(v) => set("amount", v)} />}
      </Field>
      <Field label="Date" required error={errors.date}>
        {(p) => <input {...p} type="date" className="input" max={toISODate()} min="1900-01-01" value={values.date} onChange={(e) => set("date", e.target.value)} />}
      </Field>
      <Field label="Note" error={errors.note} hint="Optional">
        {(p) => <input {...p} className="input" maxLength={100} value={values.note} onChange={(e) => set("note", e.target.value)} />}
      </Field>
      {formError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{formError}</p>}
    </form>
  );
}

export default function EntryModal({ open, mode, goal, onClose }) {
  const isDeposit = mode === "deposit";
  return (
    <Modal
      open={open && Boolean(goal)}
      onClose={onClose}
      title={isDeposit ? "Add savings" : "Withdraw savings"}
      description={goal?.name}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form={FORM_ID}>{isDeposit ? "Add to goal" : "Withdraw"}</Button>
        </>
      }
    >
      {goal && <Body goal={goal} mode={mode} onClose={onClose} />}
    </Modal>
  );
}
