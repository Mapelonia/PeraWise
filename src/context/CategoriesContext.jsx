import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  CATEGORIES_BY_TYPE, MAX_CUSTOM_PER_TYPE, applyCategoryConfig, cleanCategoryLabel, normalizeCategoryConfig,
} from "../config/categories";

export const CATEGORIES_KEY = "perawise-categories";
const CategoriesContext = createContext(null);

function read() {
  try {
    return normalizeCategoryConfig(JSON.parse(localStorage.getItem(CATEGORIES_KEY) ?? "null"));
  } catch {
    return normalizeCategoryConfig(null);
  }
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "category";
const suffix = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID().slice(0, 6) : Math.random().toString(16).slice(2, 8));

// Must wrap every provider that reads transactions, budgets or rules: the category lists have to be in place before they load.
export function CategoriesProvider({ children }) {
  const [config, setConfig] = useState(() => {
    const c = read();
    applyCategoryConfig(c);
    return c;
  });

  const commit = useCallback((next) => {
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify({ version: 1, ...next }));
    } catch {
      return { ok: false, error: "Could not save. Browser storage may be full or blocked." };
    }
    applyCategoryConfig(next);
    setConfig(next);
    return { ok: true };
  }, []);

  const labelTaken = (type, label, exceptId) =>
    CATEGORIES_BY_TYPE[type].some((c) => c.id !== exceptId && c.label.toLowerCase() === label.toLowerCase());

  const addCategory = useCallback((type, rawLabel) => {
    const label = cleanCategoryLabel(rawLabel);
    if (!label) return { ok: false, error: "Enter a category name." };
    if (config.custom[type].length >= MAX_CUSTOM_PER_TYPE) return { ok: false, error: `You can add up to ${MAX_CUSTOM_PER_TYPE} custom categories per type.` };
    if (labelTaken(type, label)) return { ok: false, error: "A category with this name already exists." };
    const id = `${type === "income" ? "in" : "ex"}-${slug(label)}-${suffix()}`;
    return commit({ ...config, custom: { ...config.custom, [type]: [...config.custom[type], { id, label }] } });
  }, [config, commit]);

  const renameCategory = useCallback((type, id, rawLabel) => {
    const label = cleanCategoryLabel(rawLabel);
    if (!label) return { ok: false, error: "Enter a category name." };
    if (labelTaken(type, label, id)) return { ok: false, error: "A category with this name already exists." };
    const custom = config.custom[type].some((c) => c.id === id);
    if (custom) return commit({ ...config, custom: { ...config.custom, [type]: config.custom[type].map((c) => (c.id === id ? { ...c, label } : c)) } });
    const builtin = CATEGORIES_BY_TYPE[type].find((c) => c.id === id);
    if (!builtin) return { ok: false, error: "Category not found." };
    const labels = { ...config.labels };
    if (label === builtin.defaultLabel) delete labels[id];
    else labels[id] = label;
    return commit({ ...config, labels });
  }, [config, commit]);

  // Callers must check the category is unused first (see lib/categoryUsage.js).
  const deleteCategory = useCallback((type, id) => {
    if (!config.custom[type].some((c) => c.id === id)) return { ok: false, error: "Only custom categories can be deleted." };
    return commit({ ...config, custom: { ...config.custom, [type]: config.custom[type].filter((c) => c.id !== id) } });
  }, [config, commit]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== CATEGORIES_KEY && e.key !== null) return;
      const c = read();
      applyCategoryConfig(c);
      setConfig(c);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const value = useMemo(() => ({ config, addCategory, renameCategory, deleteCategory }), [config, addCategory, renameCategory, deleteCategory]);
  return <CategoriesContext.Provider value={value}>{children}</CategoriesContext.Provider>;
}

export function useCategories() {
  const ctx = useContext(CategoriesContext);
  if (!ctx) throw new Error("useCategories must be used within CategoriesProvider");
  return ctx;
}
