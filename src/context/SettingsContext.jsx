import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { PAYMENT_METHODS } from "../config/categories";
import { DEFAULT_THRESHOLDS, configureThresholds } from "../lib/budget";
import { MAX_CENTS } from "../lib/validation";

export const SETTINGS_KEY = "perawise-settings";
const SettingsContext = createContext(null);

export const DEFAULT_SETTINGS = Object.freeze({
  openingBalanceCents: 0,
  defaultPaymentMethod: "", // "" = no default
  budgetCarryOver: true, // copy last month's budget into a new month automatically
  budgetWarningPct: DEFAULT_THRESHOLDS.warning,
  budgetDangerPct: DEFAULT_THRESHOLDS.danger,
});

export const validThresholds = (w, d) => Number.isInteger(w) && Number.isInteger(d) && w >= 10 && w <= 95 && d > w && d <= 100;

// Accepts anything (storage, backup file) and returns a safe settings object.
export function normalizeSettings(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const ok = validThresholds(r.budgetWarningPct, r.budgetDangerPct);
  return {
    openingBalanceCents: Number.isSafeInteger(r.openingBalanceCents) && Math.abs(r.openingBalanceCents) <= MAX_CENTS ? r.openingBalanceCents : 0,
    defaultPaymentMethod: PAYMENT_METHODS.some((m) => m.id === r.defaultPaymentMethod) ? r.defaultPaymentMethod : "",
    budgetCarryOver: r.budgetCarryOver !== false,
    budgetWarningPct: ok ? r.budgetWarningPct : DEFAULT_SETTINGS.budgetWarningPct,
    budgetDangerPct: ok ? r.budgetDangerPct : DEFAULT_SETTINGS.budgetDangerPct,
  };
}

function read() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null"));
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => {
    const s = read();
    configureThresholds(s.budgetWarningPct, s.budgetDangerPct);
    return s;
  });

  const updateSettings = useCallback((patch) => {
    const merged = { ...settings, ...patch };
    if (!validThresholds(merged.budgetWarningPct, merged.budgetDangerPct)) {
      return { ok: false, error: "The warning level must be between 10% and 95%, and the limit level must be higher (up to 100%)." };
    }
    const next = normalizeSettings(merged);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ version: 2, ...next }));
    } catch {
      return { ok: false, error: "Could not save. Browser storage may be full or blocked." };
    }
    configureThresholds(next.budgetWarningPct, next.budgetDangerPct);
    setSettings(next);
    return { ok: true };
  }, [settings]);

  const setOpeningBalance = useCallback((cents) => {
    if (!Number.isSafeInteger(cents) || Math.abs(cents) > MAX_CENTS) return { ok: false, error: "Invalid amount." };
    return updateSettings({ openingBalanceCents: cents });
  }, [updateSettings]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== SETTINGS_KEY && e.key !== null) return;
      const s = read();
      configureThresholds(s.budgetWarningPct, s.budgetDangerPct);
      setSettings(s);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = useMemo(() => ({ ...settings, updateSettings, setOpeningBalance }), [settings, updateSettings, setOpeningBalance]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used within SettingsProvider");
  return ctx;
}
