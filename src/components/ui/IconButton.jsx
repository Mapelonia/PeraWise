export default function IconButton({ icon: Icon, label, tone = "default", className = "", ...props }) {
  const tones = {
    default: "hover:bg-slate-100 hover:text-navy-800 dark:hover:bg-navy-800 dark:hover:text-white",
    danger: "hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400",
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex h-9 w-9 items-center justify-center rounded-lg text-navy-400 transition-colors dark:text-navy-300 ${tones[tone]} ${className}`}
      {...props}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
