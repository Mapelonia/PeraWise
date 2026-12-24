import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { CATEGORIES_BY_TYPE, PAYMENT_METHODS, TRANSACTION_TYPES } from "../config/categories";
import { isValidISODate, MAX_CENTS } from "../lib/validation";

export const STORAGE_KEY = "perawise-transactions";
const SCHEMA_VERSION = 1;
const DUPLICATE_WINDOW_MS = 10_000;

const TransactionsContext = createContext(null);

const newId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

// Keeps records with a usable id, type, amount and date; repairs optional fields.
export function sanitizeTransaction(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!TRANSACTION_TYPES.includes(raw.type)) return null;
  if (!Number.isSafeInteger(raw.amountCents) || raw.amountCents <= 0 || raw.amountCents > MAX_CENTS) return null;
  if (!isValidISODate(raw.date)) return null;
  const categories = CATEGORIES_BY_TYPE[raw.type];
  const now = Date.now();
  return {
    id: String(raw.id || newId()),
    type: raw.type,
    amountCents: raw.amountCents,
    category: categories.some((c) => c.id === raw.category) ? raw.category : categories[categories.length - 1].id,
    date: raw.date,
    description: typeof raw.description === "string" ? raw.description.slice(0, 120) : "",
    paymentMethod: PAYMENT_METHODS.some((m) => m.id === raw.paymentMethod) ? raw.paymentMethod : "cash",
    createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
    recurringId: typeof raw.recurringId === "string" && raw.recurringId ? raw.recurringId : null,
    occurrenceDate: isValidISODate(raw.occurrenceDate) ? raw.occurrenceDate : null,
  };
}

// A recurring occurrence may exist only once. Keeps the earliest copy if duplicates were ever saved.
export function dedupeRecurring(list) {
  const keyOf = (t) => `${t.recurringId}|${t.occurrenceDate}`;
  const earliest = new Map();
  for (const t of list) {
    if (!t.recurringId || !t.occurrenceDate) continue;
    const prev = earliest.get(keyOf(t));
    if (!prev || t.createdAt < prev.createdAt) earliest.set(keyOf(t), t);
  }
  return list.filter((t) => !t.recurringId || !t.occurrenceDate || earliest.get(keyOf(t)) === t);
}
function readStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { items: [], error: null };
    try {
      const parsed = JSON.parse(raw);
      const list = Array.isArray(parsed) ? parsed : parsed?.items;
      if (!Array.isArray(list)) throw new Error("bad shape");
      return { items: dedupeRecurring(list.map(sanitizeTransaction).filter(Boolean)), error: null };
    } catch {
      // Keep the unreadable data so it is never silently destroyed.
      localStorage.setItem(`${STORAGE_KEY}-corrupt-${Date.now()}`, raw);
      return { items: [], error: "Saved data could not be read, so it was set aside and you are starting fresh." };
    }
  } catch {
    return { items: [], error: "Browser storage is unavailable. Changes will not be saved." };
  }
}

function reducer(state, action) {
  switch (action.type) {
    case "replace":
      return action.items;
    case "add":
      return [action.item, ...state];
    case "update":
      return state.map((t) => (t.id === action.item.id ? action.item : t));
    case "delete":
      return state.filter((t) => t.id !== action.id);
    default:
      return state;
  }
}

export function TransactionsProvider({ children }) {
  const [initial] = useState(readStorage);
  const [items, dispatch] = useReducer(reducer, initial.items);
  const [storageError, setStorageError] = useState(initial.error);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  // Persist after every change (skipped when storage already matches, which also avoids cross-tab echo).
  useEffect(() => {
    try {
      const next = JSON.stringify({ version: SCHEMA_VERSION, items });
      if (localStorage.getItem(STORAGE_KEY) !== next) localStorage.setItem(STORAGE_KEY, next);
      setStorageError((e) => (e && e.startsWith("Could not save") ? null : e));
    } catch {
      setStorageError("Could not save your changes. Browser storage may be full or blocked.");
    }
  }, [items]);

  // Keep other open tabs in sync.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY || e.key === null) dispatch({ type: "replace", items: readStorage().items });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const addTransaction = useCallback((data) => {
    const now = Date.now();
    const isDuplicate = itemsRef.current.some(
      (t) =>
        now - t.createdAt < DUPLICATE_WINDOW_MS &&
        t.type === data.type &&
        t.amountCents === data.amountCents &&
        t.category === data.category &&
        t.date === data.date &&
        t.description === data.description &&
        t.paymentMethod === data.paymentMethod
    );
    if (isDuplicate) {
      return { ok: false, error: "An identical transaction was just added. Wait a few seconds if you meant to add it again." };
    }
    const item = { ...data, id: newId(), createdAt: now, updatedAt: now };
    dispatch({ type: "add", item });
    return { ok: true, item };
  }, []);

  const updateTransaction = useCallback((id, data) => {
    const existing = itemsRef.current.find((t) => t.id === id);
    if (!existing) return { ok: false, error: "This transaction no longer exists." };
    const item = { ...existing, ...data, id, updatedAt: Date.now() };
    dispatch({ type: "update", item });
    return { ok: true, item };
  }, []);

  // Used by recurring schedules. Skips any occurrence that already has a transaction, and saves immediately
  // so the schedule pointer can never get ahead of the stored transactions.
  const addTransactionsBatch = useCallback((batch) => {
    const taken = new Set(itemsRef.current.filter((t) => t.recurringId && t.occurrenceDate).map((t) => `${t.recurringId}|${t.occurrenceDate}`));
    const now = Date.now();
    const created = [];
    for (const b of batch) {
      const key = `${b.recurringId}|${b.occurrenceDate}`;
      if (taken.has(key)) continue;
      taken.add(key);
      created.push({ ...b, id: newId(), createdAt: now, updatedAt: now });
    }
    if (!created.length) return { added: 0 };
    const next = [...created, ...itemsRef.current];
    itemsRef.current = next;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, items: next })); } catch { /* the persist effect reports it */ }
    dispatch({ type: "replace", items: next });
    return { added: created.length };
  }, []);

  // Bulk import of already-validated rows (CSV import). Each row is re-sanitized, then everything is saved at once.
  const importTransactions = useCallback((rows) => {
    const now = Date.now();
    const created = rows
      .map((r, i) => sanitizeTransaction({ ...r, id: newId(), createdAt: now + i, updatedAt: now + i, recurringId: null, occurrenceDate: null }))
      .filter(Boolean);
    if (!created.length) return { ok: true, added: 0 };
    const next = [...created, ...itemsRef.current];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, items: next }));
    } catch {
      return { ok: false, added: 0, error: "Could not save the imported transactions. Browser storage may be full or blocked." };
    }
    itemsRef.current = next;
    dispatch({ type: "replace", items: next });
    return { ok: true, added: created.length };
  }, []);

  const deleteTransaction = useCallback((id) => {
    dispatch({ type: "delete", id });
    return { ok: true };
  }, []);

  const value = useMemo(
    () => ({ transactions: items, storageError, addTransaction, addTransactionsBatch, importTransactions, updateTransaction, deleteTransaction }),
    [items, storageError, addTransaction, addTransactionsBatch, importTransactions, updateTransaction, deleteTransaction]
  );

  return <TransactionsContext.Provider value={value}>{children}</TransactionsContext.Provider>;
}

export function useTransactions() {
  const ctx = useContext(TransactionsContext);
  if (!ctx) throw new Error("useTransactions must be used within TransactionsProvider");
  return ctx;
}




