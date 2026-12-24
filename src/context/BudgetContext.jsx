import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { EXPENSE_CATEGORIES } from "../config/categories";
import { isMonthKey, monthKeyOf, rollover } from "../lib/budget";
import { useSettings } from "./SettingsContext";
import { MAX_CENTS } from "../lib/validation";

export const STORAGE_KEY = "perawise-budgets";
const BudgetContext = createContext(null);

const validLimit = (v) => Number.isSafeInteger(v) && v > 0 && v <= MAX_CENTS;

export function sanitizeBudgetRecord(raw) {
  if (!raw || typeof raw !== "object") return null;
  const categories = {};
  for (const c of EXPENSE_CATEGORIES) if (validLimit(raw.categories?.[c.id])) categories[c.id] = raw.categories[c.id];
  return {
    totalCents: validLimit(raw.totalCents) ? raw.totalCents : null,
    categories,
    carriedFrom: isMonthKey(raw.carriedFrom) ? raw.carriedFrom : null,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
  };
}

function read() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { months: {}, error: null };
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.months !== "object") throw new Error("bad shape");
      const months = {};
      for (const [k, v] of Object.entries(parsed.months)) {
        const rec = isMonthKey(k) && sanitizeBudgetRecord(v);
        if (rec) months[k] = rec;
      }
      return { months, error: null };
    } catch {
      localStorage.setItem(`${STORAGE_KEY}-corrupt-${Date.now()}`, raw);
      return { months: {}, error: "Saved budgets could not be read, so they were set aside." };
    }
  } catch {
    return { months: {}, error: "Browser storage is unavailable. Budget changes will not be saved." };
  }
}

const empty = () => ({ totalCents: null, categories: {}, carriedFrom: null, updatedAt: Date.now() });

export function BudgetProvider({ children }) {
  const [initial] = useState(read);
  const [months, setMonths] = useState(initial.months);
  const [storageError, setStorageError] = useState(initial.error);
  const [currentKey, setCurrentKey] = useState(() => monthKeyOf());
  const { budgetCarryOver } = useSettings();

  // Detect a new calendar month while the app stays open.
  useEffect(() => {
    const tick = () => setCurrentKey((k) => {
      const now = monthKeyOf();
      return now === k ? k : now;
    });
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, []);

  // Monthly reset: the current month gets its own record, copied from the latest earlier budget.
  useEffect(() => {
    if (budgetCarryOver) setMonths((m) => rollover(m, currentKey));
  }, [currentKey, budgetCarryOver]);

  useEffect(() => {
    try {
      const next = JSON.stringify({ version: 1, months });
      if (localStorage.getItem(STORAGE_KEY) !== next) localStorage.setItem(STORAGE_KEY, next);
      setStorageError((e) => (e && e.startsWith("Could not save") ? null : e));
    } catch {
      setStorageError("Could not save your budget. Browser storage may be full or blocked.");
    }
  }, [months]);

  useEffect(() => {
    const onStorage = (e) => (e.key === STORAGE_KEY || e.key === null) && setMonths(read().months);
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const update = useCallback((key, change) => {
    if (!isMonthKey(key)) return;
    setMonths((m) => {
      const rec = m[key] ?? empty();
      return { ...m, [key]: { ...change(rec), carriedFrom: null, updatedAt: Date.now() } };
    });
  }, []);

  const setTotalLimit = useCallback(
    (key, cents) => update(key, (r) => ({ ...r, totalCents: cents === null ? null : validLimit(cents) ? cents : r.totalCents })),
    [update]
  );

  const setCategoryLimit = useCallback(
    (key, categoryId, cents) =>
      update(key, (r) => {
        const categories = { ...r.categories };
        if (cents === null) delete categories[categoryId];
        else if (validLimit(cents)) categories[categoryId] = cents;
        return { ...r, categories };
      }),
    [update]
  );

  const value = useMemo(
    () => ({ months, currentKey, storageError, setTotalLimit, setCategoryLimit }),
    [months, currentKey, storageError, setTotalLimit, setCategoryLimit]
  );
  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

export function useBudgets() {
  const ctx = useContext(BudgetContext);
  if (!ctx) throw new Error("useBudgets must be used within BudgetProvider");
  return ctx;
}


