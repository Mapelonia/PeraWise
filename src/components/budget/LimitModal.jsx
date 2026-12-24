import { useRef, useState } from "react";
import { MAX_CENTS, parseAmountToCents } from "../../lib/validation";
import { formatCents } from "../../lib/format";
import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Field from "../ui/Field";

const FORM_ID = "limit-form";

function Body({ initialCents, onSave, onClose }) {
  const [value, setValue] = useState(initialCents ? (initialCents / 100).toFixed(2) : "");
  const [error, setError] = useState("");
  const done = useRef(false);

  const submit = (e) => {
    e.preventDefault();
    if (done.current) return;
    const raw = value.trim();
    const cents = parseAmountToCents(raw);
    if (!raw) return setError("Enter an amount, or use Remove to clear the limit.");
    if (cents === null) return setError("Use numbers only, with up to 2 decimal places.");
    if (cents <= 0) return setError("The limit must be greater than zero.");
    if (cents > MAX_CENTS) return setError("Amount is too large.");
    done.current = true;
    onSave(cents);
  };

  return (
    <form id={FORM_ID} onSubmit={submit} noValidate>
      <Field label="Monthly limit" required error={error} hint={initialCents ? `Currently ${formatCents(initialCents)}` : undefined}>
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
              value={value}
              onChange={(e) => { setValue(e.target.value); setError(""); }}
            />
          </div>
        )}
      </Field>
    </form>
  );
}

export default function LimitModal({ open, title, description, initialCents, onSave, onRemove, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          {initialCents ? <Button variant="secondary" onClick={onRemove} className="text-rose-600 dark:text-rose-400 sm:mr-auto">Remove</Button> : null}
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form={FORM_ID}>Save</Button>
        </>
      }
    >
      <Body initialCents={initialCents} onSave={onSave} onClose={onClose} />
    </Modal>
  );
}
