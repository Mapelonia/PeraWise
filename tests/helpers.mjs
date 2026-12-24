import { createServer } from "vite";

export const results = { pass: 0, fail: 0, failures: [] };

export function check(name, ok, detail = "") {
  if (ok) results.pass++;
  else { results.fail++; results.failures.push(name); console.log("  FAIL", name, detail); }
}
export function eq(actual, expected, name) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  check(name, a === e, `\n       got:      ${a}\n       expected: ${e}`);
}
export const group = (name) => console.log(`\n${name}`);

// In-memory Storage with the parts of the Web Storage API the app uses.
export class MemoryStorage {
  constructor() { this.m = new Map(); this.failWrites = false; }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.failWrites) throw new Error("QuotaExceededError"); this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

export async function startVite() {
  return createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
}

export const mkTx = (id, type, cents, date, extra = {}) => ({
  id, type, amountCents: cents, category: type === "income" ? "salary" : "bills", date, description: id,
  paymentMethod: "cash", createdAt: 1, updatedAt: 1, recurringId: null, occurrenceDate: null, ...extra,
});

export function finish() {
  console.log(`\n${results.pass} passed, ${results.fail} failed`);
  if (results.fail) console.log("Failed:\n - " + results.failures.join("\n - "));
  return results.fail === 0;
}

