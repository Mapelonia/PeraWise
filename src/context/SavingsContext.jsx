import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSettings } from "./SettingsContext";
import { useTransactions } from "./TransactionsContext";
import { MAX_DESCRIPTION, MAX_NAME, financialPosition, goalCurrent } from "../lib/savings";
import { toISODate } from "../lib/format";
import { MAX_CENTS, isValidISODate } from "../lib/validation";

export const STORAGE_KEY = "perawise-savings";
const SavingsContext = createContext(null);
const ENTRY_TYPES = ["initial", "deposit", "withdrawal"];

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const validCents = (v) => Number.isSafeInteger(v) && v > 0 && v <= MAX_CENTS;

function sanitizeEntry(raw) {
  if (!raw || !ENTRY_TYPES.includes(raw.type) || !validCents(raw.cents)) return null;
  return {
    id: String(raw.id || newId()),
    type: raw.type,
    cents: raw.cents,
    date: isValidISODate(raw.date) ? raw.date : toISODate(),
    note: typeof raw.note === "string" ? raw.note.slice(0, 100) : "",
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now(),
  };
}

export function sanitizeGoal(raw) {
  if (!raw || typeof raw.name !== "string" || !raw.name.trim()) return null;
  if (!validCents(raw.targetCents) || !isValidISODate(raw.targetDate)) return null;
  const now = Date.now();
  const goal = {
    id: String(raw.id || newId()),
    name: raw.name.trim().slice(0, MAX_NAME),
    targetCents: raw.targetCents,
    targetDate: raw.targetDate,
    description: typeof raw.description === "string" ? raw.description.slice(0, MAX_DESCRIPTION) : "",
    completed: raw.completed === true,
    completedAt: raw.completed === true && Number.isFinite(raw.completedAt) ? raw.completedAt : null,
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
    entries: (Array.isArray(raw.entries) ? raw.entries : []).map(sanitizeEntry).filter(Boolean),
  };
  return goal;
}

function read() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { goals: [], error: null };
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.goals)) throw new Error("bad shape");
      return { goals: parsed.goals.map(sanitizeGoal).filter(Boolean), error: null };
    } catch {
      localStorage.setItem(`${STORAGE_KEY}-corrupt-${Date.now()}`, raw);
      return { goals: [], error: "Saved savings goals could not be read, so they were set aside." };
    }
  } catch {
    return { goals: [], error: "Browser storage is unavailable. Savings changes will not be saved." };
  }
}

export function SavingsProvider({ children }) {
  const [initial] = useState(read);
  const [goals, setGoals] = useState(initial.goals);
  const [storageError, setStorageError] = useState(initial.error);
  const { transactions } = useTransactions();
  const { openingBalanceCents } = useSettings();

  const position = useMemo(
    () => financialPosition(transactions, openingBalanceCents, goals),
    [transactions, openingBalanceCents, goals]
  );

  // Refs hold the latest values so rapid actions are checked against current balances.
  const goalsRef = useRef(goals);
  const baseRef = useRef(0); // net worth: unaffected by anything done here
  baseRef.current = position.netWorth;
  const commit = useCallback((next) => { goalsRef.current = next; setGoals(next); }, []);
  const availableNow = () => baseRef.current - goalsRef.current.reduce((s, g) => s + goalCurrent(g), 0);

  useEffect(() => { goalsRef.current = goals; }, [goals]);

  useEffect(() => {
    try {
      const next = JSON.stringify({ version: 1, goals });
      if (localStorage.getItem(STORAGE_KEY) !== next) localStorage.setItem(STORAGE_KEY, next);
      setStorageError((e) => (e && e.startsWith("Could not save") ? null : e));
    } catch {
      setStorageError("Could not save your savings goals. Browser storage may be full or blocked.");
    }
  }, [goals]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY || e.key === null) commit(read().goals);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [commit]);

  const createGoal = useCallback(({ name, targetCents, targetDate, description, initialCents }) => {
    if (initialCents > targetCents) return { ok: false, error: "Initial savings can't be more than the target." };
    if (initialCents > availableNow()) return { ok: false, error: "Not enough available balance for the initial savings." };
    const now = Date.now();
    const goal = {
      id: newId(), name, targetCents, targetDate, description,
      completed: false, completedAt: null, createdAt: now, updatedAt: now,
      entries: initialCents > 0 ? [{ id: newId(), type: "initial", cents: initialCents, date: toISODate(), note: "", createdAt: now }] : [],
    };
    commit([goal, ...goalsRef.current]);
    return { ok: true, goal };
  }, [commit]);

  const updateGoal = useCallback((id, { name, targetCents, targetDate, description }) => {
    if (!goalsRef.current.some((g) => g.id === id)) return { ok: false, error: "This goal no longer exists." };
    commit(goalsRef.current.map((g) => (g.id === id ? { ...g, name, targetCents, targetDate, description, updatedAt: Date.now() } : g)));
    return { ok: true };
  }, [commit]);

  // Deleting returns the goal's savings to the available balance (net worth is unchanged).
  const deleteGoal = useCallback((id) => {
    commit(goalsRef.current.filter((g) => g.id !== id));
    return { ok: true };
  }, [commit]);

  const addEntry = useCallback((id, type, { cents, date, note }) => {
    const goal = goalsRef.current.find((g) => g.id === id);
    if (!goal) return { ok: false, error: "This goal no longer exists." };
    if (!validCents(cents)) return { ok: false, error: "Invalid amount." };
    if (type === "deposit") {
      if (goal.completed) return { ok: false, error: "This goal is completed. Reopen it to add savings." };
      if (cents > availableNow()) return { ok: false, error: "Not enough available balance." };
    } else if (cents > goalCurrent(goal)) return { ok: false, error: "You can't withdraw more than is saved in this goal." };
    const now = Date.now();
    const entry = { id: newId(), type, cents, date, note, createdAt: now };
    commit(goalsRef.current.map((g) => (g.id === id ? { ...g, entries: [...g.entries, entry], updatedAt: now } : g)));
    return { ok: true };
  }, [commit]);

  const addContribution = useCallback((id, data) => addEntry(id, "deposit", data), [addEntry]);
  const withdraw = useCallback((id, data) => addEntry(id, "withdrawal", data), [addEntry]);

  const setCompleted = useCallback((id, completed) => {
    if (!goalsRef.current.some((g) => g.id === id)) return { ok: false, error: "This goal no longer exists." };
    const now = Date.now();
    commit(goalsRef.current.map((g) => (g.id === id ? { ...g, completed, completedAt: completed ? now : null, updatedAt: now } : g)));
    return { ok: true };
  }, [commit]);

  const value = useMemo(
    () => ({ goals, ...position, storageError, createGoal, updateGoal, deleteGoal, addContribution, withdraw, setCompleted }),
    [goals, position, storageError, createGoal, updateGoal, deleteGoal, addContribution, withdraw, setCompleted]
  );
  return <SavingsContext.Provider value={value}>{children}</SavingsContext.Provider>;
}

export function useSavings() {
  const ctx = useContext(SavingsContext);
  if (!ctx) throw new Error("useSavings must be used within SavingsProvider");
  return ctx;
}

