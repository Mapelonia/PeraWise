import {
  HandCoins, Banknote, Laptop, Rocket, Gift, CirclePlus,
  Utensils, Bus, GraduationCap, ShoppingBag, Repeat, Receipt, Film, Sparkles, Ellipsis,
  Smartphone, Landmark, CreditCard, Tag,
} from "lucide-react";

export const TRANSACTION_TYPES = ["income", "expense"];

export const INCOME_CATEGORIES = [
  { id: "allowance", label: "Allowance", icon: HandCoins },
  { id: "salary", label: "Salary", icon: Banknote },
  { id: "freelance", label: "Freelance Work", icon: Laptop },
  { id: "side-hustle", label: "Side Hustle", icon: Rocket },
  { id: "gifts", label: "Gifts", icon: Gift },
  { id: "other-income", label: "Other Income", icon: CirclePlus },
];

export const EXPENSE_CATEGORIES = [
  { id: "food-drinks", label: "Food and Drinks", icon: Utensils },
  { id: "transportation", label: "Transportation", icon: Bus },
  { id: "school", label: "School Expenses", icon: GraduationCap },
  { id: "shopping", label: "Shopping", icon: ShoppingBag },
  { id: "subscriptions", label: "Subscriptions", icon: Repeat },
  { id: "bills", label: "Bills", icon: Receipt },
  { id: "entertainment", label: "Entertainment", icon: Film },
  { id: "personal-care", label: "Personal Care", icon: Sparkles },
  { id: "others", label: "Others", icon: Ellipsis },
];

export const PAYMENT_METHODS = [
  { id: "cash", label: "Cash", icon: Banknote },
  { id: "gcash", label: "GCash", icon: Smartphone },
  { id: "maya", label: "Maya", icon: Smartphone },
  { id: "bank-transfer", label: "Bank Transfer", icon: Landmark },
  { id: "debit-card", label: "Debit Card", icon: CreditCard },
  { id: "credit-card", label: "Credit Card", icon: CreditCard },
];

export const CATEGORIES_BY_TYPE = { income: INCOME_CATEGORIES, expense: EXPENSE_CATEGORIES };

export const getCategory = (type, id) => CATEGORIES_BY_TYPE[type]?.find((c) => c.id === id);
export const getPaymentMethod = (id) => PAYMENT_METHODS.find((m) => m.id === id);

// Fixed chart colors per expense category so a category keeps its color everywhere.
export const EXPENSE_COLORS = {
  "food-drinks": "#10b981",
  transportation: "#3b82f6",
  school: "#f59e0b",
  shopping: "#8b5cf6",
  subscriptions: "#ec4899",
  bills: "#14b8a6",
  entertainment: "#f97316",
  "personal-care": "#84cc16",
  others: "#64748b",
};

// ---- User-customizable categories --------------------------------------------------------------
// Built-in categories can be renamed and custom ones added. The exported arrays are updated IN PLACE so every
// module that reads them (validation, budgets, charts, filters) sees the current list without extra wiring.
// Ids never change, so stored transactions keep pointing at the right category after a rename.

export const MAX_CUSTOM_PER_TYPE = 20;
export const MAX_CATEGORY_LABEL = 30;
const BUILTIN_COUNT = { income: INCOME_CATEGORIES.length, expense: EXPENSE_CATEGORIES.length };
const CUSTOM_COLORS = ["#06b6d4", "#a855f7", "#ef4444", "#eab308", "#22c55e", "#0ea5e9", "#d946ef", "#f43f5e", "#78716c", "#2dd4bf"];
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
const builtinColors = { ...EXPENSE_COLORS };
for (const list of Object.values(CATEGORIES_BY_TYPE)) for (const c of list) c.defaultLabel = c.label;
const BUILTIN_IDS = new Set(Object.values(CATEGORIES_BY_TYPE).flatMap((l) => l.map((c) => c.id)));

export const isValidCategoryId = (id) => typeof id === "string" && ID_PATTERN.test(id);
export const cleanCategoryLabel = (s) => String(s ?? "").replace(/[\u0000-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_CATEGORY_LABEL);

export const EMPTY_CATEGORY_CONFIG = Object.freeze({ custom: { income: [], expense: [] }, labels: {} });

// config = { custom: { income: [{id,label}], expense: [{id,label}] }, labels: { [builtinId]: label } }
// Bumped whenever names change, so caches built from labels (like search text) know to rebuild.
export let categoryVersion = 0;

export function applyCategoryConfig(config = EMPTY_CATEGORY_CONFIG) {
  categoryVersion++;
  for (const type of ["income", "expense"]) {
    const list = CATEGORIES_BY_TYPE[type];
    list.splice(BUILTIN_COUNT[type]);
    for (const c of list) c.label = config.labels?.[c.id] ?? c.defaultLabel;
    (config.custom?.[type] ?? []).forEach((c, i) => {
      list.push({ id: c.id, label: c.label, icon: Tag, custom: true });
      if (type === "expense") EXPENSE_COLORS[c.id] = CUSTOM_COLORS[i % CUSTOM_COLORS.length];
    });
  }
  for (const k of Object.keys(EXPENSE_COLORS)) if (!(k in builtinColors) && !EXPENSE_CATEGORIES.some((c) => c.id === k)) delete EXPENSE_COLORS[k];
}

// Validates untrusted config (from storage or a backup file). Never throws.
export function normalizeCategoryConfig(raw) {
  const out = { custom: { income: [], expense: [] }, labels: {} };
  if (!raw || typeof raw !== "object") return out;
  for (const type of ["income", "expense"]) {
    const seen = new Set(CATEGORIES_BY_TYPE[type].slice(0, BUILTIN_COUNT[type]).map((c) => c.id));
    const labels = new Set();
    for (const c of Array.isArray(raw.custom?.[type]) ? raw.custom[type] : []) {
      const label = cleanCategoryLabel(c?.label);
      if (!isValidCategoryId(c?.id) || seen.has(c.id) || !label || labels.has(label.toLowerCase())) continue;
      if (out.custom[type].length >= MAX_CUSTOM_PER_TYPE) break;
      seen.add(c.id); labels.add(label.toLowerCase());
      out.custom[type].push({ id: c.id, label });
    }
  }
  if (raw.labels && typeof raw.labels === "object") {
    for (const [id, label] of Object.entries(raw.labels)) {
      const clean = cleanCategoryLabel(label);
      if (BUILTIN_IDS.has(id) && clean) out.labels[id] = clean;
    }
  }
  return out;
}


// Snapshot of what is currently applied (used to put things back after validating a backup file).
export function getActiveCategoryConfig() {
  const out = { custom: { income: [], expense: [] }, labels: {} };
  for (const type of ["income", "expense"]) {
    for (const c of CATEGORIES_BY_TYPE[type]) {
      if (c.custom) out.custom[type].push({ id: c.id, label: c.label });
      else if (c.label !== c.defaultLabel) out.labels[c.id] = c.label;
    }
  }
  return out;
}

