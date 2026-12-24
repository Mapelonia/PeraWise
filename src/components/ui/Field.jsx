import { useId } from "react";

// Label + control + error wiring. `children` receives props to spread on the control.
export default function Field({ label, error, hint, required = false, className = "", children }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
        {required && <span className="text-rose-500" aria-hidden="true"> *</span>}
      </label>
      {children({ id, "aria-invalid": error ? "true" : undefined, "aria-describedby": describedBy, "aria-required": required || undefined })}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-navy-400 dark:text-navy-300">{hint}</p>
      ) : null}
    </div>
  );
}
