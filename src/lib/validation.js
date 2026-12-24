import { CATEGORIES_BY_TYPE, PAYMENT_METHODS, TRANSACTION_TYPES } from "../config/categories";
import { parseISODate, toISODate } from "./format";

export const MAX_CENTS = 99_999_999_999; // just under ₱1 billion
export const MAX_DESCRIPTION = 120;

// Converts user input like "1,250.5" or "₱ 99" into integer centavos. Returns null if invalid.
export function parseAmountToCents(input) {
  const cleaned = String(input ?? "").replace(/[₱,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function isValidISODate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = parseISODate(value);
  return toISODate(d) === value && d.getFullYear() >= 1900 && d.getFullYear() <= 2100;
}

// Returns { errors, data }. `data` is only meaningful when `errors` is empty.
export function validateTransaction(values) {
  const errors = {};

  if (!TRANSACTION_TYPES.includes(values.type)) errors.type = "Choose income or expense.";

  const rawAmount = String(values.amount ?? "").trim();
  const cents = parseAmountToCents(rawAmount);
  if (!rawAmount) errors.amount = "Enter an amount.";
  else if (cents === null) errors.amount = "Use numbers only, with up to 2 decimal places.";
  else if (cents <= 0) errors.amount = "Amount must be greater than zero.";
  else if (cents > MAX_CENTS) errors.amount = "Amount is too large.";

  if (!values.category) errors.category = "Select a category.";
  else if (!CATEGORIES_BY_TYPE[values.type]?.some((c) => c.id === values.category))
    errors.category = "Select a category that matches the type.";

  if (!values.date) errors.date = "Select a date.";
  else if (!isValidISODate(values.date)) errors.date = "Enter a valid date.";

  if (!values.paymentMethod) errors.paymentMethod = "Select a payment method.";
  else if (!PAYMENT_METHODS.some((m) => m.id === values.paymentMethod))
    errors.paymentMethod = "Select a valid payment method.";

  const description = String(values.description ?? "").trim();
  if (description.length > MAX_DESCRIPTION) errors.description = `Keep it under ${MAX_DESCRIPTION} characters.`;

  return {
    errors,
    data: {
      type: values.type,
      amountCents: cents,
      category: values.category,
      date: values.date,
      description,
      paymentMethod: values.paymentMethod,
    },
  };
}

// Like parseAmountToCents but allows a leading minus and zero (used for the opening balance).
export function parseSignedAmountToCents(input) {
  const raw = String(input ?? "").replace(/[₱,\s]/g, "").replace("−", "-");
  const negative = raw.startsWith("-");
  const cents = parseAmountToCents(negative ? raw.slice(1) : raw);
  if (cents === null || cents > MAX_CENTS) return null;
  return negative ? -cents : cents;
}
