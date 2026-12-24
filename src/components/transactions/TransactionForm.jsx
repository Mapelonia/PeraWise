import { useRef, useState } from "react";
import { getCategory, CATEGORIES_BY_TYPE, PAYMENT_METHODS } from "../../config/categories";
import { toISODate } from "../../lib/format";
import { MAX_DESCRIPTION, validateTransaction } from "../../lib/validation";
import { useSettings } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import { useTransactions } from "../../context/TransactionsContext";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Field from "../ui/Field";

const FORM_ID = "transaction-form";

function initialValues(transaction, defaultType, defaultDate, defaultMethod) {
  if (transaction) {
    return {
      type: transaction.type,
      amount: (transaction.amountCents / 100).toFixed(2),
      category: transaction.category,
      date: transaction.date,
      description: transaction.description,
      paymentMethod: transaction.paymentMethod,
    };
  }
  return { type: defaultType, amount: "", category: "", date: defaultDate || toISODate(), description: "", paymentMethod: defaultMethod || "" };
}

function FormBody({ transaction, defaultType, defaultDate, lockType, onClose }) {
  const { addTransaction, updateTransaction } = useTransactions();
  const toast = useToast();
  const { defaultPaymentMethod } = useSettings();
  const [values, setValues] = useState(() => initialValues(transaction, defaultType, defaultDate, defaultPaymentMethod));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const submitted = useRef(false); // blocks double-clicks / double Enter before state updates land
  const formRef = useRef(null);
  const isEdit = Boolean(transaction);

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
    setFormError("");
  };

  const setType = (type) => {
    setValues((v) => ({ ...v, type, category: getCategory(type, v.category) ? v.category : "" }));
    setErrors((e) => ({ ...e, type: undefined, category: undefined }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (submitted.current) return;

    const { errors: found, data } = validateTransaction(values);
    setErrors(found);
    if (Object.keys(found).length) {
      requestAnimationFrame(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }

    submitted.current = true;
    const result = isEdit ? updateTransaction(transaction.id, data) : addTransaction(data);
    if (!result.ok) {
      submitted.current = false;
      setFormError(result.error);
      return;
    }
    toast.success(isEdit ? "Transaction updated" : "Transaction added");
    onClose();
  };

  const categories = CATEGORIES_BY_TYPE[values.type];

  return (
    <form id={FORM_ID} ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-4">
      {!lockType && (
        <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-navy-800">
          {["expense", "income"].map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={values.type === t}
              onClick={() => setType(t)}
              className={`rounded-lg py-2 text-sm font-medium capitalize transition-all duration-200 ${
                values.type === t
                  ? t === "income"
                    ? "bg-emerald-500 text-white shadow-sm"
                    : "bg-white text-rose-600 shadow-sm dark:bg-navy-600 dark:text-rose-300"
                  : "text-navy-500 hover:text-navy-800 dark:text-navy-300 dark:hover:text-white"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <Field label="Amount" required error={errors.amount}>
        {(p) => (
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-navy-400" aria-hidden="true">₱</span>
            <input
              {...p}
              data-autofocus
              className="input pl-8"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0.00"
              value={values.amount}
              onChange={(e) => set("amount", e.target.value)}
            />
          </div>
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" required error={errors.category}>
          {(p) => (
            <select {...p} className="input" value={values.category} onChange={(e) => set("category", e.target.value)}>
              <option value="">Select category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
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
      </div>

      <Field label="Date" required error={errors.date}>
        {(p) => (
          <input {...p} type="date" className="input" min="1900-01-01" max="2100-12-31" value={values.date} onChange={(e) => set("date", e.target.value)} />
        )}
      </Field>

      <Field label="Description" error={errors.description} hint={`Optional · ${values.description.length}/${MAX_DESCRIPTION}`}>
        {(p) => (
          <input {...p} className="input" maxLength={MAX_DESCRIPTION} placeholder="e.g. Lunch with friends" value={values.description} onChange={(e) => set("description", e.target.value)} />
        )}
      </Field>

      {formError && (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">{formError}</p>
      )}

    </form>
  );
}

export default function TransactionForm({ open, onClose, transaction = null, defaultType = "expense", defaultDate = "", lockType = false }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transaction ? "Edit transaction" : "Add transaction"}
      description={transaction ? "Update the details below." : "Record a new income or expense."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form={FORM_ID}>{transaction ? "Save changes" : "Add transaction"}</Button>
        </>
      }
    >
      <FormBody transaction={transaction} defaultType={defaultType} defaultDate={defaultDate} lockType={lockType} onClose={onClose} />
    </Modal>
  );
}



