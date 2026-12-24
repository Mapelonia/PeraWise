const VARIANTS = {
  primary: "bg-emerald-500 text-white shadow-sm hover:bg-emerald-600 active:bg-emerald-700",
  secondary:
    "border border-slate-200 bg-white text-navy-800 hover:bg-slate-50 dark:border-navy-700 dark:bg-navy-900 dark:text-navy-100 dark:hover:bg-navy-800",
  danger: "bg-rose-600 text-white shadow-sm hover:bg-rose-700 active:bg-rose-800",
  ghost: "text-navy-600 hover:bg-slate-100 dark:text-navy-200 dark:hover:bg-navy-800",
};
const SIZES = { md: "px-4 py-2.5 text-sm", sm: "px-3 py-1.5 text-sm" };

export default function Button({ variant = "primary", size = "md", icon: Icon, className = "", children, type = "button", ...props }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
      {children}
    </button>
  );
}
