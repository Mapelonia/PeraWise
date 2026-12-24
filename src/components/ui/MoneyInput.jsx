// Text input with a ₱ prefix. Spread Field's props onto it.
export default function MoneyInput({ value, onChange, placeholder = "0.00", ...props }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-navy-400" aria-hidden="true">₱</span>
      <input {...props} className="input pl-8" inputMode="decimal" autoComplete="off" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
