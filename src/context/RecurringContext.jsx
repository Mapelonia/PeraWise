import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES_BY_TYPE, PAYMENT_METHODS } from "../config/categories";
import { toISODate } from "../lib/format";
import { FREQUENCIES, MAX_NAME, latestOccurrence, planGeneration } from "../lib/recurring";
import { MAX_CENTS, isValidISODate } from "../lib/validation";
import { useTransactions } from "./TransactionsContext";

export const STORAGE_KEY = "perawise-recurring";
const RecurringContext = createContext(null);

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function sanitizeRule(raw) {
  if (!raw || typeof raw.name !== "string" || !raw.name.trim()) return null;
  if (raw.type !== "income" && raw.type !== "expense") return null;
  if (!Number.isSafeInteger(raw.amountCents) || raw.amountCents <= 0 || raw.amountCents > MAX_CENTS) return null;
  if (!FREQUENCIES.some((f) => f.id === raw.frequency) || !isValidISODate(raw.startDate)) return null;
  const cats = CATEGORIES_BY_TYPE[raw.type];
  const now = Date.now();
  return {
    id: String(raw.id || newId()),
    name: raw.name.trim().slice(0, MAX_NAME),
    type: raw.type,
    amountCents: raw.amountCents,
    category: cats.some((c) => c.id === raw.category) ? raw.category : cats[cats.length - 1].id,
    paymentMethod: PAYMENT_METHODS.some((m) => m.id === raw.paymentMethod) ? raw.paymentMethod : "cash",
    frequency: raw.frequency,
    startDate: raw.startDate,
    endDate: isValidISODate(raw.endDate) && raw.endDate >= raw.startDate ? raw.endDate : null,
    status: raw.status === "paused" ? "paused" : "active",
    lastGeneratedDate: isValidISODate(raw.lastGeneratedDate) ? raw.lastGeneratedDate : null,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
  };
}

function read() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { rules: [], error: null };
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.rules)) throw new Error("bad shape");
      return { rules: parsed.rules.map(sanitizeRule).filter(Boolean), error: null };
    } catch {
      localStorage.setItem(`${STORAGE_KEY}-corrupt-${Date.now()}`, raw);
      return { rules: [], error: "Saved recurring transactions could not be read, so they were set aside." };
    }
  } catch {
    return { rules: [], error: "Browser storage is unavailable. Recurring changes will not be saved." };
  }
}

export function RecurringProvider({ children }) {
  const [initial] = useState(read);
  const [rules, setRules] = useState(initial.rules);
  const [storageError, setStorageError] = useState(initial.error);
  const [today, setToday] = useState(() => toISODate());
  const { addTransactionsBatch } = useTransactions();
  const rulesRef = useRef(rules);
  rulesRef.current = rules;
  const commit = useCallback((next) => { rulesRef.current = next; setRules(next); }, []);

  // Notice a new day while the app stays open.
  useEffect(() => {
    const tick = () => setToday((d) => { const n = toISODate(); return n === d ? d : n; });
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, []);

  // Record every due occurrence once. Safe to run repeatedly: the batch skips occurrences that already exist,
  // and each rule's pointer only moves forward.
  useEffect(() => {
    const { items, pointers } = planGeneration(rulesRef.current, today);
    const ids = Object.keys(pointers);
    if (!ids.length) return;
    if (items.length) addTransactionsBatch(items);
    commit(rulesRef.current.map((r) => (pointers[r.id] ? { ...r, lastGeneratedDate: pointers[r.id] } : r)));
  }, [rules, today, addTransactionsBatch, commit]);

  useEffect(() => {
    try {
      const next = JSON.stringify({ version: 1, rules });
      if (localStorage.getItem(STORAGE_KEY) !== next) localStorage.setItem(STORAGE_KEY, next);
      setStorageError((e) => (e && e.startsWith("Could not save") ? null : e));
    } catch {
      setStorageError("Could not save your recurring transactions. Browser storage may be full or blocked.");
    }
  }, [rules]);

  useEffect(() => {
    const onStorage = (e) => (e.key === STORAGE_KEY || e.key === null) && commit(read().rules);
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [commit]);

  // Nothing before today is back-filled: a new or changed schedule starts recording from today.
  const createRule = useCallback((data) => {
    const now = Date.now();
    const rule = { ...data, id: newId(), status: "active", lastGeneratedDate: null, createdAt: now, updatedAt: now };
    rule.lastGeneratedDate = latestOccurrence(rule, today);
    commit([rule, ...rulesRef.current]);
    return { ok: true, rule };
  }, [commit, today]);

  const updateRule = useCallback((id, data) => {
    const old = rulesRef.current.find((r) => r.id === id);
    if (!old) return { ok: false, error: "This recurring transaction no longer exists." };
    const next = { ...old, ...data, updatedAt: Date.now() };
    const scheduleChanged = old.frequency !== next.frequency || old.startDate !== next.startDate || old.endDate !== next.endDate;
    if (scheduleChanged) {
      const before = latestOccurrence(next, today);
      next.lastGeneratedDate = old.lastGeneratedDate && before && old.lastGeneratedDate > before ? old.lastGeneratedDate : before;
    }
    commit(rulesRef.current.map((r) => (r.id === id ? next : r)));
    return { ok: true };
  }, [commit, today]);

  const deleteRule = useCallback((id) => {
    commit(rulesRef.current.filter((r) => r.id !== id));
    return { ok: true };
  }, [commit]);

  // Pausing stops recording. Resuming skips occurrences that were missed while paused.
  const setStatus = useCallback((id, status) => {
    commit(rulesRef.current.map((r) => {
      if (r.id !== id) return r;
      const next = { ...r, status, updatedAt: Date.now() };
      if (status === "active") next.lastGeneratedDate = latestOccurrence(next, today, true) ?? r.lastGeneratedDate;
      return next;
    }));
    return { ok: true };
  }, [commit, today]);

  const value = useMemo(
    () => ({ rules, today, storageError, createRule, updateRule, deleteRule, setStatus }),
    [rules, today, storageError, createRule, updateRule, deleteRule, setStatus]
  );
  return <RecurringContext.Provider value={value}>{children}</RecurringContext.Provider>;
}

export function useRecurring() {
  const ctx = useContext(RecurringContext);
  if (!ctx) throw new Error("useRecurring must be used within RecurringProvider");
  return ctx;
}

