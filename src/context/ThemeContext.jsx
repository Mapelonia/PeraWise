import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "perawise-theme";
const ThemeContext = createContext(null);
const PREFERENCES = ["light", "dark", "system"];

const systemTheme = () => (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");

function getInitialPreference() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (PREFERENCES.includes(saved)) return saved;
  } catch {
    /* storage unavailable */
  }
  return "system";
}

// preference: what the user chose (light, dark or system). theme: what is actually applied.
export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(getInitialPreference);
  const [system, setSystem] = useState(systemTheme);
  const theme = preference === "system" ? system : preference;

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq?.addEventListener) return;
    const onChange = () => setSystem(mq.matches ? "dark" : "light");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0a1428" : "#f8fafc");
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      /* storage unavailable */
    }
  }, [preference]);

  const setTheme = useCallback((p) => PREFERENCES.includes(p) && setPreference(p), []);
  const toggleTheme = useCallback(() => setPreference(theme === "dark" ? "light" : "dark"), [theme]);
  const value = useMemo(() => ({ theme, preference, setTheme, toggleTheme }), [theme, preference, setTheme, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
