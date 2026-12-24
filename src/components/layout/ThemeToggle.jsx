import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";

export default function ThemeToggle({ showLabel = false }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`flex items-center gap-3 rounded-xl text-sm font-medium text-navy-600 transition-colors hover:bg-slate-100 dark:text-navy-200 dark:hover:bg-navy-800 ${
        showLabel ? "w-full px-3 py-2.5" : "h-10 w-10 justify-center"
      }`}
    >
      <span className="relative h-5 w-5">
        <Sun className={`absolute inset-0 h-5 w-5 transition-all duration-300 ${isDark ? "rotate-0 opacity-100" : "-rotate-90 opacity-0"}`} aria-hidden="true" />
        <Moon className={`absolute inset-0 h-5 w-5 transition-all duration-300 ${isDark ? "rotate-90 opacity-0" : "rotate-0 opacity-100"}`} aria-hidden="true" />
      </span>
      {showLabel && <span>{isDark ? "Light mode" : "Dark mode"}</span>}
    </button>
  );
}
