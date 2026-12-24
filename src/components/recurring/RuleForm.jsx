import { useRef, useState } from "react";
import { CATEGORIES_BY_TYPE, PAYMENT_METHODS } from "../../config/categories";
import { useRecurring } from "../../context/RecurringContext";
import { useSettings } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import { formatCents, formatDate, toISODate } from "../../lib/format";
import { FREQUENCIES, MAX_NAME, describeSchedule, validateRuleInput } from "../../lib/recurring";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Field from "../ui/Field";
import MoneyInput from "../ui/MoneyInput";

const FORM_ID = "recurring-form";
const PRESETS = [
  { label: "Subscription", type: "expense", category: "subscriptions" },
  { label: "Allowance", type: "income", category: "allowance" },
  { label: "Bill", type: "expense", category: "bills" },
  { label: "Other income", type: "income", category: "other-income" },
  { label: "Other expense", type: "expense", category: "others" },
];

function Body({ rule, onClose }) {
  const { createRule, updateRule, today } = useRecurring();
  const { defaultPaymentMethod } = useSettings();
  const toast = useToast();
  const isEdit = Boolean(rule);
  const [values, setValues] = useState({
    name: rule?.name ?? "",
    type: rule?.type ?? "expense",
    amount: rule ? (rule.amountCents / 100).toFixed(2) : "",
    category: rule?.category ?? "",
    paymentMethod: rule?.paymentMethod ?? defaultPaymentMethod ?? "",
    frequency: rule?.frequency ?? "monthly",
    startDate: rule?.startDate ?? today,
    endDate: rule?.endDate ?? "",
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
  const setType = (type) => {
    setValues((v) => ({ ...v, type, category: CATEGORIES_BY_TYPE[type].some((c) => c.id === v.category) ? v.category : "" }));
    setErrors((e) => ({ ...e, type: undefined, category: undefined }));
  };
  const applyPreset = (p) => setValues((v) => ({ ...v, type: p.type, category: p.category, name: v.name || p.label }));

  const submit = (e) => {
    e.preventDefault();
    if (submitted.current) return;
    const { errors: found, data } = validateRuleInput(values, { isEdit, originalStart: rule?.startDate, todayISO: today });
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    submitted.current = true;
    const result = isEdit ? updateRule(rule.id, data) : createRule(data);
    if (!result.ok) {
      submitted.current = false;
      setFormError(result.error);
      return;
    }
    toast.success(isEdit ? "Schedule updated" : data.startDate === today ? "Recurring transaction created and today's was recorded" : "Recurring transaction created");
    onClose();
  };

  const preview = values.startDate && FREQUENCIES.some((f) => f.id === values.frequency)
    ? describeSchedule({ frequency: values.frequency, startDate: values.startDate })
    : "";

  return (
    <form id={FORM_ID} ref={formRef} onSubmit={submit} noValidate className="space-y-4">
      {!isEdit && (
        <div className="flex flex-wrap gap-2" aria-label="Quick start">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" onClick={() => applyPreset(p)}
              className="rounded-full border border-slate-200 px-3 py-1 text-xs font-medium text-navy-600 transition-colors hover:border-emerald-500 hover:text-emerald-600 dark:border-navy-700 dark:text-navy-200 dark:hover:text-emerald-400">
              {p.label}
            </button>
          ))}
        </div>
      )}

      <Field label="Name" required error={errors.name} hint="Shown as the description of each recorded transaction">
        {(p) => <input {...p} data-autofocus className="input" maxLength={MAX_NAME} placeholder="e.g. Netflix" value={values.name} onChange={(e) => set("name", e.target.value)} />}
      </Field>

      <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-navy-800">
        {["expense", "income"].map((t) => (
          <button key={t} type="button" role="radio" aria-checked={values.type === t} onClick={() => setType(t)}
            className={`rounded-lg py-2 text-sm font-medium capitalize transition-all duration-200 ${
              values.type === t ? (t === "income" ? "bg-emerald-500 text-white shadow-sm" : "bg-white text-rose-600 shadow-sm dark:bg-navy-600 dark:text-rose-300") : "text-navy-500 hover:text-navy-800 dark:text-navy-300 dark:hover:text-white"
            }`}>
            {t}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" required error={errors.amount}>
          {(p) => <MoneyInput {...p} value={values.amount} onChange={(v) => set("amount", v)} />}
        </Field>
        <Field label="Repeats" required error={errors.frequency}>
          {(p) => (
            <select {...p} className="input" value={values.frequency} onChange={(e) => set("frequency", e.target.value)}>
              {FREQUENCIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Category" required error={errors.category}>
          {(p) => (
            <select {...p} className="input" value={values.category} onChange={(e) => set("category", e.target.value)}>
              <option value="">Select category</option>
              {CATEGORIES_BY_TYPE[values.type].map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Payment method" required error={errors.paymentMethod}>
          {(p) => (
            <select {...p} className="input" value={values.paymentMethod} onChange={(e) => set("paymentMethod", e.target.value)}>
              <option value="">Select method</option>
              {PAYMENT_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Start date" required error={errors.startDate}>
          {(p) => <input {...p} type="date" className="input" min={isEdit && rule.startDate < today ? undefined : today} max="2100-12-31" value={values.startDate} onChange={(e) => set("startDate", e.target.value)} />}
        </Field>
        <Field label="End date" error={errors.endDate} hint="Optional">
          {(p) => <input {...p} type="date" className="input" min={values.startDate || undefined} max="2100-12-31" value={values.endDate} onChange={(e) => set("endDate", e.target.value)} />}
        </Field>
      </div>

      {preview && (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-navy-600 dark:bg-navy-800/60 dark:text-navy-200">
          <strong>{preview}</strong>
          {values.amount && !errors.amount ? ` · ${formatCents(Math.round(parseFloat(String(values.amount).replace(/,/g, "")) * 100) || 0)}` : ""}.{" "}
          {values.startDate === toISODate() && !isEdit
            ? "The first transaction is dated today, so it is recorded as soon as you save."
            : isEdit
              ? "Changes apply to future occurrences. Transactions already recorded stay as they are."
              : `Nothing is recorded until ${values.startDate ? formatDate(values.startDate) : "the start date"}, and scheduled items don't affect your balance until then.`}
        </p>
      )}

      {formError && <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{formError}</p>}
    </form>
  );
}

export default function RuleForm({ open, rule = null, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={rule ? "Edit recurring transaction" : "New recurring transaction"}
      description="A schedule that records a transaction for you each time it is due."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form={FORM_ID}>{rule ? "Save changes" : "Create schedule"}</Button>
        </>
      }
    >
      <Body rule={rule} onClose={onClose} />
    </Modal>
  );
}

