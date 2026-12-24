import { EMPTY_CATEGORY_CONFIG, applyCategoryConfig, getActiveCategoryConfig, normalizeCategoryConfig } from "../config/categories";
import { CATEGORIES_KEY } from "../context/CategoriesContext";
import { STORAGE_KEY as BUDGETS_KEY, sanitizeBudgetRecord } from "../context/BudgetContext";
import { STORAGE_KEY as RECURRING_KEY, sanitizeRule } from "../context/RecurringContext";
import { STORAGE_KEY as SAVINGS_KEY, sanitizeGoal } from "../context/SavingsContext";
import { SETTINGS_KEY, normalizeSettings } from "../context/SettingsContext";
import { STORAGE_KEY as TRANSACTIONS_KEY, dedupeRecurring, sanitizeTransaction } from "../context/TransactionsContext";
import { toISODate } from "./format";
import { isMonthKey } from "./budget";

// Backup files are untrusted input. Every section is size-checked, type-checked and rebuilt through the same
// sanitizers the app uses when it loads from storage, so a damaged or hand-edited file cannot inject bad data.

export const APP_ID = "PeraWise";
const LEGACY_APP_IDS = ["MyFinance"]; // backups made before the rename
export const BACKUP_FORMAT = 1;
export const MAX_BACKUP_CHARS = 25 * 1024 * 1024;
export const LIMITS = { transactions: 100000, goals: 500, rules: 500, budgetMonths: 1200, entriesPerGoal: 20000 };
const PBKDF2_ITERATIONS = 310000;
const MIN_ITERATIONS = 100000;
const MAX_ITERATIONS = 2000000;
export const FLASH_KEY = "perawise-flash";

export class BackupError extends Error {}

const FINANCIAL_KEYS = [TRANSACTIONS_KEY, BUDGETS_KEY, SAVINGS_KEY, RECURRING_KEY];
export const ALL_DATA_KEYS = [SETTINGS_KEY, CATEGORIES_KEY, ...FINANCIAL_KEYS];

// ---- encoding helpers ----------------------------------------------------------------------------
const enc = new TextEncoder();
const dec = new TextDecoder();
const toB64 = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (b64) => {
  try {
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  } catch {
    throw new BackupError("The backup file is damaged (invalid encoding).");
  }
};

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", enc.encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function deriveKey(passphrase, salt, iterations) {
  const material = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

// ---- building a backup ---------------------------------------------------------------------------
export function buildBackupData({ settings, categories, transactions, budgets, savings, recurring }) {
  return {
    settings: normalizeSettings(settings),
    categories: { custom: categories.custom, labels: categories.labels },
    transactions,
    budgets,
    savings,
    recurring,
  };
}

// Returns the text of the backup file. With a passphrase the whole payload is encrypted (AES-256-GCM).
export async function createBackup(data, { passphrase = "", now = new Date() } = {}) {
  const payload = { app: APP_ID, format: BACKUP_FORMAT, exportedAt: now.toISOString(), data, checksum: await sha256Hex(JSON.stringify(data)) };
  if (!passphrase) return JSON.stringify(payload, null, 2);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, PBKDF2_ITERATIONS);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(payload))));
  return JSON.stringify({
    app: APP_ID, format: BACKUP_FORMAT, encrypted: true,
    kdf: { name: "PBKDF2", hash: "SHA-256", iterations: PBKDF2_ITERATIONS, salt: toB64(salt) },
    cipher: { name: "AES-GCM", iv: toB64(iv) },
    data: toB64(cipher),
  }, null, 2);
}

export const backupFileName = (encrypted, now = new Date()) => `perawise-backup-${toISODate(now)}${encrypted ? "-encrypted" : ""}.json`;

// ---- reading a backup ----------------------------------------------------------------------------
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function checkEnvelope(o) {
  if (!isObj(o) || (o.app !== APP_ID && !LEGACY_APP_IDS.includes(o.app))) throw new BackupError("This is not a PeraWise backup file.");
  if (!Number.isInteger(o.format) || o.format < 1) throw new BackupError("This backup file has an unknown format.");
  if (o.format > BACKUP_FORMAT) throw new BackupError("This backup was made by a newer version of PeraWise and can't be read here.");
}

/** Returns { needsPassphrase: true } or { data }. Throws BackupError with a user-friendly message. */
export async function readBackup(text, { passphrase = "" } = {}) {
  if (typeof text !== "string" || text.length === 0) throw new BackupError("The file is empty.");
  if (text.length > MAX_BACKUP_CHARS) throw new BackupError("The file is too large to be a PeraWise backup.");
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError("This file is not valid JSON, so it isn't a usable backup.");
  }
  checkEnvelope(file);

  let payload = file;
  if (file.encrypted === true) {
    if (!passphrase) return { needsPassphrase: true };
    const iterations = file.kdf?.iterations;
    if (!isObj(file.kdf) || !isObj(file.cipher) || typeof file.data !== "string" || !Number.isInteger(iterations) || iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
      throw new BackupError("The encrypted backup is damaged.");
    }
    const salt = fromB64(String(file.kdf.salt)), iv = fromB64(String(file.cipher.iv));
    if (salt.length !== 16 || iv.length !== 12) throw new BackupError("The encrypted backup is damaged.");
    try {
      const key = await deriveKey(passphrase, salt, iterations);
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, fromB64(file.data));
      payload = JSON.parse(dec.decode(plain));
    } catch {
      throw new BackupError("Wrong passphrase, or the backup is damaged.");
    }
    checkEnvelope(payload);
  }

  if (!isObj(payload.data)) throw new BackupError("The backup has no data section.");
  if (payload.checksum !== undefined) {
    if (typeof payload.checksum !== "string" || payload.checksum !== (await sha256Hex(JSON.stringify(payload.data)))) {
      throw new BackupError("The backup failed its integrity check. It may be incomplete, damaged or edited.");
    }
  }
  return { data: payload.data, exportedAt: typeof payload.exportedAt === "string" ? payload.exportedAt.slice(0, 40) : null };
}

/**
 * Rebuilds every section from untrusted data. Returns { stores, summary }; nothing is written yet.
 * Categories are applied temporarily so custom category ids in the file are recognised, then put back.
 */
export function validateBackupData(data) {
  const arr = (v, name, max) => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) throw new BackupError(`The ${name} section of the backup is damaged.`);
    if (v.length > max) throw new BackupError(`The ${name} section has too many records (${v.length.toLocaleString()}).`);
    return v;
  };
  const rawTx = arr(data.transactions, "transactions", LIMITS.transactions);
  const rawGoals = arr(data.savings, "savings", LIMITS.goals);
  const rawRules = arr(data.recurring, "recurring", LIMITS.rules);
  if (data.budgets !== undefined && !isObj(data.budgets)) throw new BackupError("The budgets section of the backup is damaged.");
  if (Object.keys(data.budgets ?? {}).length > LIMITS.budgetMonths) throw new BackupError("The budgets section has too many months.");
  for (const g of rawGoals) if (isObj(g) && Array.isArray(g.entries) && g.entries.length > LIMITS.entriesPerGoal) throw new BackupError("A savings goal has too many entries.");

  const previous = getActiveCategoryConfig();
  const categories = normalizeCategoryConfig(data.categories);
  applyCategoryConfig(categories);
  try {
    const transactions = dedupeRecurring(rawTx.map(sanitizeTransaction).filter(Boolean));
    const savings = rawGoals.map(sanitizeGoal).filter(Boolean);
    const recurring = rawRules.map(sanitizeRule).filter(Boolean);
    const budgets = {};
    for (const [k, v] of Object.entries(data.budgets ?? {})) {
      const rec = isMonthKey(k) ? sanitizeBudgetRecord(v) : null;
      if (rec) budgets[k] = rec;
    }
    const stores = { settings: normalizeSettings(data.settings), categories, transactions, budgets, savings, recurring };
    const found = rawTx.length + rawGoals.length + rawRules.length + Object.keys(data.budgets ?? {}).length;
    if (found === 0 && !isObj(data.settings)) throw new BackupError("The backup doesn't contain any PeraWise data.");
    const skipped = (rawTx.length - transactions.length) + (rawGoals.length - savings.length) + (rawRules.length - recurring.length) + (Object.keys(data.budgets ?? {}).length - Object.keys(budgets).length);
    return {
      stores,
      summary: {
        transactions: transactions.length,
        goals: savings.length,
        rules: recurring.length,
        budgetMonths: Object.keys(budgets).length,
        customCategories: categories.custom.income.length + categories.custom.expense.length,
        openingBalanceCents: stores.settings.openingBalanceCents,
        skipped,
      },
    };
  } finally {
    applyCategoryConfig(previous ?? EMPTY_CATEGORY_CONFIG);
  }
}

// ---- writing -------------------------------------------------------------------------------------
/** Writes every section, or none: if any write fails the previous values are put back. */
export function writeStores(stores, storage = localStorage) {
  const next = {
    [SETTINGS_KEY]: JSON.stringify({ version: 2, ...stores.settings }),
    [CATEGORIES_KEY]: JSON.stringify({ version: 1, ...stores.categories }),
    [TRANSACTIONS_KEY]: JSON.stringify({ version: 1, items: stores.transactions }),
    [BUDGETS_KEY]: JSON.stringify({ version: 1, months: stores.budgets }),
    [SAVINGS_KEY]: JSON.stringify({ version: 1, goals: stores.savings }),
    [RECURRING_KEY]: JSON.stringify({ version: 1, rules: stores.recurring }),
  };
  const before = Object.fromEntries(Object.keys(next).map((k) => [k, storage.getItem(k)]));
  try {
    for (const [k, v] of Object.entries(next)) storage.setItem(k, v);
  } catch {
    for (const [k, v] of Object.entries(before)) v === null ? storage.removeItem(k) : storage.setItem(k, v);
    throw new BackupError("Could not save the restored data. Browser storage may be full. Nothing was changed.");
  }
}

/** Removes transactions, budgets, savings goals, recurring schedules and the opening balance. Preferences stay. */
export function clearFinancialData(storage = localStorage) {
  for (const k of FINANCIAL_KEYS) storage.removeItem(k);
  for (let i = storage.length - 1; i >= 0; i--) {
    const k = storage.key(i);
    if (k && /^perawise-.*-corrupt-/.test(k)) storage.removeItem(k);
  }
  const s = normalizeSettings(JSON.parse(storage.getItem(SETTINGS_KEY) ?? "null"));
  storage.setItem(SETTINGS_KEY, JSON.stringify({ version: 2, ...s, openingBalanceCents: 0 }));
}

export const setFlash = (message) => { try { sessionStorage.setItem(FLASH_KEY, message); } catch { /* ignore */ } };
export function takeFlash() {
  try {
    const m = sessionStorage.getItem(FLASH_KEY);
    if (m) sessionStorage.removeItem(FLASH_KEY);
    return m;
  } catch {
    return null;
  }
}
