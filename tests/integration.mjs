// End-to-end tests: the real app rendered in a simulated browser (jsdom), driven the way a user would.
import { JSDOM } from "jsdom";
import { MemoryStorage, check, eq, finish, group, mkTx, startVite } from "./helpers.mjs";

// ---------- browser environment ----------
const dom = new JSDOM('<!doctype html><html><head><meta name="theme-color" content="#fff"></head><body><div id="root"></div></body></html>', { url: "http://localhost/", pretendToBeVisual: true });
const w = dom.window;
for (const k of ["window", "document", "navigator", "HTMLElement", "Node", "Event", "MouseEvent", "KeyboardEvent", "HTMLInputElement", "HTMLSelectElement", "HTMLTextAreaElement", "HTMLAnchorElement", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "File", "FileReader", "Blob"]) {
  try { globalThis[k] = w[k]; } catch { Object.defineProperty(globalThis, k, { value: w[k], configurable: true }); }
}
const storage = new MemoryStorage();
Object.defineProperty(w, "localStorage", { value: storage, configurable: true });
globalThis.localStorage = storage;
globalThis.sessionStorage = new MemoryStorage();
Object.defineProperty(w, "sessionStorage", { value: globalThis.sessionStorage, configurable: true });
let systemDark = false;
const mqListeners = new Set();
w.matchMedia = (q) => ({ get matches() { return q.includes("dark") ? systemDark : false; }, addEventListener: (_, f) => mqListeners.add(f), removeEventListener: (_, f) => mqListeners.delete(f) });
w.scrollTo = () => {};
w.ResizeObserver = globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
if (!w.Blob.prototype.text) w.Blob.prototype.text = function () { return new Promise((res, rej) => { const r = new w.FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(this); }); };
const downloads = [];
let lastBlob = null;
globalThis.URL.createObjectURL = (b) => { lastBlob = b; return "blob:test"; };
globalThis.URL.revokeObjectURL = () => {};
// Download links are recorded instead of followed; every other link behaves normally.
const origClick = w.HTMLElement.prototype.click, origDispatch = w.EventTarget.prototype.dispatchEvent;
w.HTMLAnchorElement.prototype.click = function () { if (this.download) downloads.push({ name: this.download, blob: lastBlob }); else origClick.call(this); };
w.HTMLAnchorElement.prototype.dispatchEvent = function (e) { if (this.download && e.type === "click") { downloads.push({ name: this.download, blob: lastBlob }); return true; } return origDispatch.call(this, e); };
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Anything the app logs as an error or warning during normal use is a failure.
const problems = [];
const ignorable = (m) => /width\(0\) and height\(0\)|The width\(-?\d+\) and height\(-?\d+\) of chart/.test(m); // jsdom has no layout
for (const level of ["error", "warn"]) { const orig = console[level]; console[level] = (...a) => { const m = a.map(String).join(" "); if (!ignorable(m)) problems.push(`${level}: ${m.slice(0, 300)}`); else orig; }; }

const vite = await startVite();
const L = (p) => vite.ssrLoadModule(p);
const React = (await import("react")).default ?? (await import("react"));
const { act } = React; const h = React.createElement;
const { createRoot } = await import("react-dom/client");
const { MemoryRouter, useLocation } = await import("react-router-dom");
const P = {};
for (const [n, f] of [["Theme", "ThemeContext"], ["Toast", "ToastContext"], ["Categories", "CategoriesContext"], ["Settings", "SettingsContext"], ["Transactions", "TransactionsContext"], ["Recurring", "RecurringContext"], ["Savings", "SavingsContext"], ["Budget", "BudgetContext"]]) P[n] = (await L(`/src/context/${f}.jsx`))[`${n}Provider`];
const hooks = {
  tx: (await L("/src/context/TransactionsContext.jsx")).useTransactions, rec: (await L("/src/context/RecurringContext.jsx")).useRecurring, sav: (await L("/src/context/SavingsContext.jsx")).useSavings,
  bud: (await L("/src/context/BudgetContext.jsx")).useBudgets, set: (await L("/src/context/SettingsContext.jsx")).useSettings, cat: (await L("/src/context/CategoriesContext.jsx")).useCategories, theme: (await L("/src/context/ThemeContext.jsx")).useTheme,
};
const App = (await L("/src/App.jsx")).default;
const F = await L("/src/lib/format.js"), Bk = await L("/src/lib/backup.js"), Rt = await L("/src/lib/runtime.js"), Cat = await L("/src/config/categories.js"), TCsv = await L("/src/lib/transactionsCsv.js");

// ---------- harness ----------
const ctx = {};
const Probe = () => { for (const [k, hook] of Object.entries(hooks)) ctx[k] = hook(); ctx.path = useLocation().pathname; return null; };
let root = null;
let reloads = 0;
Rt.runtime.reload = () => { reloads++; };
const today = F.toISODate(), addD = F.addDays;
const month = today.slice(0, 7);

async function mount(path = "/") {
  root = createRoot(document.getElementById("root"));
  const tree = h(P.Theme, null, h(P.Toast, null, h(P.Categories, null, h(P.Settings, null, h(P.Transactions, null, h(P.Recurring, null, h(P.Savings, null, h(P.Budget, null, h(MemoryRouter, { initialEntries: [path] }, h(Probe), h(App))))))))));
  await act(async () => root.render(h(React.StrictMode, null, tree)));
  await settle();
}
async function unmount() { if (root) await act(async () => root.unmount()); root = null; document.body.innerHTML = '<div id="root"></div>'; document.documentElement.classList.remove("dark"); }
async function fresh() { await unmount(); storage.clear(); globalThis.sessionStorage.clear(); downloads.length = 0; systemDark = false; }
// Waits for lazy page chunks and effects to finish.
const settle = async (n = 3) => {
  for (let i = 0; i < 400; i++) { await act(async () => { await new Promise((r) => setTimeout(r, 15)); }); if (!document.querySelector("[aria-label=\"Loading page\"]") && i >= n) break; }
};
async function waitFor(fn, label, ms = 5000) { const end = Date.now() + ms; while (Date.now() < end) { try { const v = fn(); if (v) return v; } catch { /* retry */ } await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); } throw new Error(`timed out waiting for ${label}`); }
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const text = () => document.body.textContent;
const byText = (t, sel = "button", r = document) => $$(sel, r).find((e) => e.textContent.trim() === t) ?? $$(sel, r).find((e) => e.textContent.trim().includes(t));
const click = async (el, label = "element") => { if (!el) throw new Error(`cannot click: ${label} not found (${new Error().stack.split("\n")[2].trim().replace(/.*integration\.mjs:/, "line ")})`); await act(async () => el.click()); };
const type = async (el, v) => { const proto = el.tagName === "SELECT" ? w.HTMLSelectElement.prototype : el.tagName === "TEXTAREA" ? w.HTMLTextAreaElement.prototype : w.HTMLInputElement.prototype; await act(async () => { Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v); el.dispatchEvent(new w.Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true })); }); };
const submit = async (formId) => act(async () => { const f = $(`#${formId}`); f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); });
const dialog = () => $('[role="dialog"]');
const readTx = () => JSON.parse(storage.getItem("perawise-transactions") ?? '{"items":[]}').items;
const seed = (key, value) => storage.setItem(key, JSON.stringify(value));
const seedTx = (items) => seed("perawise-transactions", { version: 1, items });
const fileOf = (content, name) => new w.File([content], name);
const pick = async (selector, file) => act(async () => { const input = $(selector); Object.defineProperty(input, "files", { value: [file], configurable: true }); input.dispatchEvent(new w.Event("change", { bubbles: true })); });
const goto = async (label) => {
  await click($$("aside nav a").find((a) => a.textContent.trim() === label) ?? $$("a").find((a) => a.textContent.trim() === label), `nav link ${label}`);
  await waitFor(() => document.title.startsWith(label), `${label} page (path=${ctx.path}, title=${document.title}, h1=${$("h1")?.textContent})`, 8000); // lazy pages keep the old screen until ready
  await settle();
};
const blobText = (d) => d.blob.text();

async function test(name, fn) {
  group(name);
  try { await fresh(); await fn(); } catch (e) { check(`${name}: ${e.message}`, false, e.stack?.split("\n")[1] ?? ""); }
  finally { await unmount(); }
}

// ---------- tests ----------
await test("Adding, editing, deleting and finding transactions", async () => {
  await mount("/transactions");
  check("empty state shown", text().includes("No transactions yet"));
  await click(byText("Add transaction"));
  check("add form opens", !!dialog());
  await submit("transaction-form");
  check("required fields are enforced", ["Enter an amount.", "Select a category.", "Select a payment method."].every((m) => text().includes(m)));
  eq(readTx().length, 0, "nothing saved from an invalid form");
  await type($('input[placeholder="0.00"]'), "-5"); await submit("transaction-form");
  check("negative amount rejected", text().includes("Use numbers only"));
  await type($('input[placeholder="0.00"]'), "1,250.50");
  await type($$("select", dialog()).find((s) => [...s.options].some((o) => o.value === "food-drinks")), "food-drinks");
  await type($$("select", dialog()).find((s) => [...s.options].some((o) => o.value === "gcash")), "gcash");
  await type($('input[placeholder="e.g. Lunch with friends"]'), "Lunch");
  await type($('input[type="date"]', dialog()), "2025-02-30"); await submit("transaction-form");
  check("impossible date rejected", text().includes("Select a date.") && readTx().length === 0);
  await type($('input[type="date"]', dialog()), today);
  await act(async () => { const f = $("#transaction-form"); f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); });
  eq(readTx().length, 1, "double submit saves one transaction");
  eq([readTx()[0].amountCents, readTx()[0].category, readTx()[0].paymentMethod, readTx()[0].description], [125050, "food-drinks", "gcash", "Lunch"], "saved fields");
  check("list updates automatically", text().includes("Lunch") && text().includes("−₱1,250.50") && !dialog());
  check("success notification shown", text().includes("Transaction added"));

  // edit
  await click($('button[aria-label="Edit transaction"]'));
  eq($('input[placeholder="0.00"]').value, "1250.50", "edit form is pre-filled");
  await type($('input[placeholder="0.00"]'), "1000");
  await click(byText("Save changes", "button", dialog()));
  eq(readTx()[0].amountCents, 100000, "edit saved"); check("list shows edited amount", text().includes("₱1,000.00") && !text().includes("1,250.50"));

  // second transaction, search and filter
  await click(byText("Add transaction"));
  await click($$('[role="radio"]', dialog()).find((b) => b.textContent.trim() === "income"));
  await type($('input[placeholder="0.00"]'), "20000");
  await type($$("select", dialog()).find((s) => [...s.options].some((o) => o.value === "salary")), "salary");
  await type($$("select", dialog()).find((s) => [...s.options].some((o) => o.value === "cash")), "cash");
  await type($('input[placeholder="e.g. Lunch with friends"]'), "March pay");
  await submit("transaction-form");
  eq(readTx().length, 2, "second transaction saved");
  await type($('input[type="search"]'), "march");
  check("search narrows the list", text().includes("March pay") && !text().includes("Lunch"));
  await type($('input[type="search"]'), "zzz");
  check("no results shows a helpful empty state", text().includes("No matching transactions"));
  await click(byText("Clear filters"));
  check("clearing filters restores the list", text().includes("Lunch") && text().includes("March pay"));
  const typeSel = $$("select").find((s) => [...s.options].some((o) => o.value === "all" && o.textContent === "All types"));
  await type(typeSel, "income");
  check("type filter works", text().includes("March pay") && !text().includes("Lunch"));
  await type(typeSel, "all");

  // details, delete with confirmation
  await click($('button[aria-label^="View details: Lunch"]'));
  check("details show every field", text().includes("Transaction details") && text().includes("GCash") && text().includes("Food and Drinks"));
  await click(byText("Delete", "button", dialog()));
  check("asks before deleting", text().includes("Delete transaction?"));
  await click(byText("Cancel", "button", dialog()));
  eq(readTx().length, 2, "cancel keeps the transaction");
  await click($('button[aria-label="Delete transaction"]'));
  await click(byText("Delete", "button", dialog()));
  check("deleted after confirming", readTx().length === 1 && text().includes("Transaction deleted"));
});

await test("Dashboard, income and expense totals are accurate", async () => {
  seed("perawise-settings", { openingBalanceCents: 100000 });
  seedTx([mkTx("p", "income", 2000000, today, { category: "salary" }), mkTx("r", "expense", 500050, today, { category: "bills" }), mkTx("o", "expense", 250000, addD(today, -75), { category: "food-drinks" }), mkTx("s", "income", 1, addD(today, -75))]);
  await mount("/");
  const t = text();
  check("balance = opening + income - expenses (₱1,000 + ₱20,000.01 - ₱7,500.50)", t.includes("₱13,499.51"), t.slice(0, 400));
  check("total income and expenses", t.includes("₱20,000.01") && t.includes("₱7,500.50"));
  check("this month's net cash flow", t.includes("+₱14,999.50"));
  await goto("Expenses"); check("Expenses page lists only expenses", text().includes("₱5,000.50") && !text().includes("March") && $$("li").some((li) => li.textContent.includes("r")));
  await goto("Income"); check("Income page lists income", text().includes("+₱20,000.00"));
});

await test("Budget calculations and alerts", async () => {
  seedTx([mkTx("e1", "expense", 75000, today, { category: "food-drinks" })]);
  await mount("/budget");
  check("no budget yet", text().includes("Not set"));
  await click(byText("Set monthly budget"));
  await type($('[role="dialog"] input'), "1000"); await submit("limit-form");
  check("monthly budget saved", text().includes("₱1,000.00") && text().includes("₱750.00") && text().includes("₱250.00"));
  check("75% is in the warning band", text().includes("75%") && text().includes("Approaching limit"));
  check("alert shown at 70%+", text().includes("Monthly budget") && text().includes("has used 75% of its budget"));
  const bar = $('[role="progressbar"][aria-label="Budget progress"]'); check("progress bar reflects usage", bar && bar.getAttribute("aria-valuenow") === "75");
  await act(async () => { ctx.tx.addTransaction({ type: "expense", amountCents: 20000, category: "bills", date: today, description: "x", paymentMethod: "cash" }); }); await settle();
  check("95% turns red and warns", text().includes("95%") && text().includes("Near limit"));
  await act(async () => { ctx.tx.addTransaction({ type: "expense", amountCents: 10000, category: "shopping", date: today, description: "y", paymentMethod: "cash" }); }); await settle();
  check("over budget is reported", text().includes("Over budget") && text().includes("₱50.00"));
  await click($('button[aria-label="Set Food and Drinks limit"]')); await type($('[role="dialog"] input'), "500"); await submit("limit-form");
  check("category budget saved and exceeded", text().includes("/ ₱500.00") && text().includes("₱250.00 over"));
  eq(ctx.bud.months[month].categories["food-drinks"], 50000, "category limit stored");
});

await test("Savings goals move money without changing net worth", async () => {
  seedTx([mkTx("i", "income", 500000, today)]);
  await mount("/savings-goals");
  check("empty state", text().includes("No savings goals yet"));
  eq([ctx.sav.netWorth, ctx.sav.available], [500000, 500000], "starting position");
  await click(byText("New goal"));
  await click(byText("Laptop Fund", "button", dialog()));
  await type($$("input", dialog()).find((i) => i.getAttribute("inputmode") === "decimal"), "3000");
  await type($('input[type="date"]', dialog()), addD(today, 90));
  await type($$("input", dialog()).filter((i) => i.getAttribute("inputmode") === "decimal")[1], "1000");
  await submit("goal-form");
  eq([ctx.sav.goals.length, ctx.sav.savings, ctx.sav.available, ctx.sav.netWorth], [1, 100000, 400000, 500000], "initial savings transferred; net worth unchanged");
  check("goal card shows progress", text().includes("Laptop Fund") && text().includes("33%") && text().includes("₱2,000.00"));
  await click(byText("Add money")); await type($('input[inputmode="decimal"]', dialog()), "9999"); await submit("entry-form");
  check("can't save more than is available", text().includes("only have ₱4,000.00 available") && ctx.sav.savings === 100000);
  await type($('input[inputmode="decimal"]', dialog()), "500"); await submit("entry-form");
  eq([ctx.sav.savings, ctx.sav.available, ctx.sav.netWorth], [150000, 350000, 500000], "deposit");
  await click(byText("Withdraw", "button")); await type($('input[inputmode="decimal"]', dialog()), "2000"); await submit("entry-form");
  check("can't withdraw more than saved", text().includes("only has ₱1,500.00 saved"));
  await type($('input[inputmode="decimal"]', dialog()), "200"); await submit("entry-form");
  eq([ctx.sav.savings, ctx.sav.available, ctx.sav.netWorth], [130000, 370000, 500000], "withdrawal returns money to available");
  eq(readTx().length, 1, "no income or expense records were created by saving");
  check("Total Savings card", text().includes("₱1,300.00"));
  await click(byText("Complete")); check("asks before completing an unfinished goal", text().includes("Mark as completed?")); await click(byText("Mark completed", "button", dialog()));
  check("goal moves to Completed", text().includes("Completed (1)") && ctx.sav.goals[0].completed === true);
  await goto("Dashboard"); check("dashboard reflects savings", text().includes("In savings") && text().includes("₱1,300.00") && text().includes("₱5,000.00"), text().slice(0, 700));
});

await test("Recurring transactions are recorded once", async () => {
  seed("perawise-recurring", { version: 1, rules: [{ id: "r1", name: "Gym", type: "expense", amountCents: 100000, category: "bills", paymentMethod: "cash", frequency: "daily", startDate: addD(today, -3), endDate: null, status: "active", lastGeneratedDate: null, createdAt: 1, updatedAt: 1 }] });
  await mount("/recurring");
  eq(readTx().filter((t) => t.recurringId === "r1").map((t) => t.date).sort(), [addD(today, -3), addD(today, -2), addD(today, -1), today], "missed days are caught up");
  await unmount(); await mount("/recurring");
  eq(readTx().length, 4, "reopening the app adds nothing");
  await click(byText("Pause")); await settle(); eq(ctx.rec.rules[0].status, "paused", "pause");
  await click(byText("Resume")); await settle(); eq(readTx().length, 4, "resume doesn't duplicate");
  await click(byText("New recurring")); await click(byText("Subscription", "button", dialog()));
  await type($('input[placeholder="e.g. Netflix"]'), "Netflix"); await type($('input[placeholder="0.00"]'), "549");
  await type($$("select", dialog()).find((s) => [...s.options].some((o) => o.value === "gcash")), "gcash");
  await act(async () => { const f = $("#recurring-form"); f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); f.dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true })); });
  eq(ctx.rec.rules.length, 2, "one schedule created despite a double submit");
  eq(readTx().filter((t) => t.description === "Netflix").length, 1, "today's occurrence recorded once");
  const future = addD(today, 7);
  await act(async () => { ctx.rec.createRule({ name: "Rent", type: "expense", amountCents: 900000, category: "bills", paymentMethod: "cash", frequency: "monthly", startDate: future, endDate: null }); }); await settle();
  eq(ctx.sav.netWorth, -(4 * 100000 + 54900), "a future schedule doesn't change the balance");
  check("shows under upcoming", text().includes("Upcoming Transactions") && text().includes("Rent"));
  await click($('button[aria-label="Delete Netflix"]')); await click(byText("Delete", "button", dialog()));
  check("deleting a schedule keeps its history", ctx.rec.rules.length === 2 && !ctx.rec.rules.some((r) => r.name === "Netflix") && readTx().some((t) => t.description === "Netflix"));
});

await test("Calendar shows daily totals and adds transactions for a date", async () => {
  seedTx([mkTx("a", "income", 2000000, today), mkTx("b", "expense", 500000, today), mkTx("c", "expense", 15000, addD(today, -1))]);
  await mount("/calendar");
  check("selected day shows income, expenses and balance change", text().includes("₱20,000.00") && text().includes("₱5,000.00") && text().includes("+₱15,000.00"));
  const cell = (iso) => $$("button[aria-pressed]").find((b) => b.getAttribute("aria-label").startsWith(F.formatDate(iso, { weekday: "long", month: "long", day: "numeric", year: "numeric" })));
  let selected = today;
  if (addD(today, -1).slice(0, 7) === month) { selected = addD(today, -1); await click(cell(selected)); check("choosing another date shows its transactions", $("h2", $("main")) && text().includes("−₱150.00") && text().includes(F.formatDate(selected, { weekday: "long", month: "long", day: "numeric", year: "numeric" }))); }
  await click(byText("Add transaction"));
  eq($('input[type="date"]', dialog()).value, selected, "form opens on the selected date");
});

await test("Settings: appearance, defaults, categories and budget preferences", async () => {
  await mount("/settings");
  // theme
  await click(byText("Dark", "[role=radio]")); check("dark mode applies", document.documentElement.classList.contains("dark") && storage.getItem("perawise-theme") === "dark");
  await click(byText("Light", "[role=radio]")); check("light mode applies", !document.documentElement.classList.contains("dark"));
  systemDark = true; await act(async () => mqListeners.forEach((f) => f())); await click(byText("System", "[role=radio]")); check("system follows the device (dark)", document.documentElement.classList.contains("dark"));
  systemDark = false; await act(async () => mqListeners.forEach((f) => f())); check("system follows the device (light)", !document.documentElement.classList.contains("dark"));
  await click($('button[aria-label="Switch to dark mode"]')); check("sidebar toggle switches theme", document.documentElement.classList.contains("dark") && ctx.theme.preference === "dark");
  await click(byText("Light", "[role=radio]"));
  // opening balance
  await type($('input[aria-label="Opening balance"]'), "abc"); await click(byText("Save", "button", $('input[aria-label="Opening balance"]').closest("form")));
  check("invalid opening balance rejected", text().includes("Enter a valid amount") && ctx.set.openingBalanceCents === 0);
  await type($('input[aria-label="Opening balance"]'), "2,500.50"); await click(byText("Save", "button", $('input[aria-label="Opening balance"]').closest("form")));
  eq(ctx.set.openingBalanceCents, 250050, "opening balance saved");
  // default payment method
  await type($("#default-method"), "maya"); eq(ctx.set.defaultPaymentMethod, "maya", "default payment method saved");
  // categories
  await type($("#new-category"), "Pets"); await click(byText("Add", "button", $("#new-category").closest("form")));
  check("custom category added", text().includes("Pets") && ctx.cat.config.custom.expense.length === 1);
  await type($("#new-category"), "pets"); await click(byText("Add", "button", $("#new-category").closest("form")));
  check("duplicate names rejected", text().includes("already exists"));
  await click($('button[aria-label="Rename Bills"]')); await type($('input[aria-label="New name for Bills"]'), "Utilities"); await click($('button[aria-label="Save name"]'));
  check("built-in category renamed", ctx.cat.config.labels.bills === "Utilities" && Cat.getCategory("expense", "bills").label === "Utilities");
  await click($('button[aria-label="Delete Pets"]')); await click(byText("Delete", "button", dialog()));
  check("unused custom category deleted", ctx.cat.config.custom.expense.length === 0);
  await type($("#new-category"), "Gadgets"); await click(byText("Add", "button", $("#new-category").closest("form")));
  const gid = ctx.cat.config.custom.expense[0].id;
  await act(async () => { ctx.tx.addTransaction({ type: "expense", amountCents: 100, category: gid, date: today, description: "g", paymentMethod: "cash" }); }); await settle();
  await click($('button[aria-label="Delete Gadgets"]'));
  check("category in use can't be deleted", text().includes("is used by 1 transaction") && ctx.cat.config.custom.expense.length === 1 && !dialog());
  // budget prefs
  await click($('button[role="switch"]')); eq(ctx.set.budgetCarryOver, false, "carry-over switched off");
  const [wIn, dIn] = $$('input[inputmode="numeric"]');
  await type(wIn, "95"); await type(dIn, "80"); await click(byText("Save", "button", wIn.closest("form")));
  check("invalid alert levels rejected", text().includes("Use whole numbers") && ctx.set.budgetWarningPct === 70);
  await type(wIn, "80"); await type(dIn, "95"); await click(byText("Save", "button", wIn.closest("form")));
  eq([ctx.set.budgetWarningPct, ctx.set.budgetDangerPct], [80, 95], "alert levels saved");
  // everything above is used by the rest of the app
  await goto("Transactions"); await click(byText("Add transaction"));
  eq($$("select", dialog()).find((s) => [...s.options].some((o) => o.value === "gcash")).value, "maya", "new transactions start with the default payment method");
  check("custom and renamed categories appear in the form", [...$$("select", dialog())[0].options].some((o) => o.textContent === "Gadgets") && [...$$("select", dialog())[0].options].some((o) => o.textContent === "Utilities"));
  await unmount(); await mount("/settings");
  check("settings survive a reload", ctx.set.openingBalanceCents === 250050 && ctx.set.budgetWarningPct === 80 && ctx.cat.config.labels.bills === "Utilities" && ctx.theme.preference === "light");
});

await test("Importing and exporting transactions as CSV", async () => {
  seedTx([mkTx("keep", "expense", 10000, "2025-03-01", { description: "Coffee", category: "food-drinks" })]);
  await mount("/settings");
  await click(byText("Export CSV", "button", $('[aria-labelledby="sec-data-management"]')));
  eq(downloads.length, 1, "export downloads a file"); check("file name is dated", /^perawise-transactions-\d{4}-\d{2}-\d{2}\.csv$/.test(downloads[0].name));
  const exported = await blobText(downloads[0]); check("export contains the data", exported.includes('"Coffee"') && exported.includes("100.00"));
  const csv = ["Date,Type,Category,Description,Payment Method,Amount", "2025-03-01,expense,Food and Drinks,Coffee,Cash,100", "2025-03-02,expense,Bills,Meralco,GCash,\"2,500.75\"", "2025-03-03,income,Salary,Pay,Bank Transfer,20000", "2025-13-01,expense,Bills,Bad date,Cash,5", "2025-03-04,expense,Bills,Bad amount,Cash,abc"].join("\n");
  await pick('input[aria-label="Choose a CSV file to import"]', fileOf(csv, "bank.csv"));
  await waitFor(() => text().includes("Ready to import"), "import preview");
  check("preview explains what will happen", text().includes("Import 2 transactions") && text().includes("Row 5") && text().includes("Row 6") && text().includes("Skip the 1 transaction"));
  await click(byText("Import 2 transactions")); await settle();
  eq(readTx().length, 3, "valid rows imported, duplicate and invalid rows skipped");
  eq(readTx().find((t) => t.description === "Meralco")?.amountCents, 250075, "amount parsed with thousands separator");
  await pick('input[aria-label="Choose a CSV file to import"]', fileOf(csv, "bank.csv")); await waitFor(() => text().includes("Ready to import"), "second preview");
  check("importing the same file again adds nothing", text().includes("Nothing to import") && byText("Nothing to import").disabled);
  await click(byText("Cancel", "button", dialog()));
  await pick('input[aria-label="Choose a CSV file to import"]', fileOf("<html>not csv</html>", "x.csv")); await waitFor(() => dialog() && dialog().querySelector('[role="alert"]'), "import error");
  check("unusable files give a clear message", text().includes('header with at least "Date" and "Amount"'));
  eq(readTx().length, 3, "nothing changed by a bad file");
});

await test("Backup, restore and delete all data", async () => {
  const rich = [mkTx("a", "income", 2000000, today), mkTx("b", "expense", 150000, today, { category: "food-drinks" })];
  seedTx(rich); seed("perawise-settings", { openingBalanceCents: 500000, defaultPaymentMethod: "gcash" });
  seed("perawise-savings", { version: 1, goals: [{ id: "g", name: "Trip", targetCents: 1000000, targetDate: addD(today, 100), description: "", completed: false, completedAt: null, createdAt: 1, updatedAt: 1, entries: [{ id: "e", type: "initial", cents: 100000, date: today, note: "", createdAt: 1 }] }] });
  seed("perawise-budgets", { version: 1, months: { [month]: { totalCents: 300000, categories: {}, carriedFrom: null, updatedAt: 1 } } });
  await mount("/settings");
  const netBefore = ctx.sav.netWorth;
  // plain backup
  await click(byText("Download backup")); await submit("backup-form"); await waitFor(() => downloads.length === 1, "backup download");
  const plainText = await blobText(downloads[0]); const plain = JSON.parse(plainText);
  check("backup file is complete", plain.app === "PeraWise" && plain.data.transactions.length === 2 && plain.data.savings.length === 1 && !!plain.checksum && /backup-\d{4}/.test(downloads[0].name));
  check("last backup is remembered", text().includes("Last backup"));
  // encrypted backup
  await click(byText("Download backup")); const pass = $('input[type="password"]'); await type(pass, "short"); await submit("backup-form");
  check("weak passphrase refused", text().includes("at least 8 characters"));
  await type(pass, "correct horse"); await type($$('input[type="password"]')[1], "different"); await submit("backup-form");
  check("mismatched passphrases refused", text().includes("don't match"));
  await type($$('input[type="password"]')[1], "correct horse"); await submit("backup-form"); await waitFor(() => downloads.length === 2, "encrypted download");
  const encText = await blobText(downloads[1]); check("encrypted backup doesn't expose data", JSON.parse(encText).encrypted === true && !encText.includes("Trip") && /encrypted/.test(downloads[1].name));

  // restore onto an empty app
  await unmount(); storage.clear(); await mount("/settings");
  eq(ctx.tx.transactions.length, 0, "app is empty before restoring");
  await pick('input[aria-label="Choose a backup file to restore"]', fileOf("{\"hello\":1}", "bad.json")); await waitFor(() => dialog()?.querySelector('[role="alert"]'), "bad backup message");
  check("wrong file is rejected clearly", text().includes("not a PeraWise backup")); check("restore button not offered for bad file", !byText("Replace my data"));
  eq(ctx.tx.transactions.length, 0, "bad file changed nothing"); await click(byText("Cancel", "button", dialog()));
  await pick('input[aria-label="Choose a backup file to restore"]', fileOf(plainText.replace('"amountCents": 2000000', '"amountCents": 1'), "edited.json")); await waitFor(() => dialog()?.querySelector('[role="alert"]'), "tamper message");
  check("edited backup fails integrity check", text().includes("integrity check")); await click(byText("Cancel", "button", dialog()));
  await pick('input[aria-label="Choose a backup file to restore"]', fileOf(encText, "enc.json")); await waitFor(() => text().includes("This backup is encrypted"), "passphrase prompt");
  await type($('input[type="password"]', dialog()), "wrong guess"); await submit("unlock-form"); await waitFor(() => text().includes("Wrong passphrase"), "wrong passphrase");
  await type($('input[type="password"]', dialog()), "correct horse"); await submit("unlock-form"); await waitFor(() => byText("Replace my data"), "decrypted preview");
  check("preview shows what will be restored", text().includes("Transactions") && text().includes("₱5,000.00") && text().includes("can't be undone"));
  const reloadsBefore = reloads;
  await click(byText("Replace my data"));
  eq(reloads, reloadsBefore + 1, "app reloads after restoring"); check("a success message is queued for after the reload", globalThis.sessionStorage.getItem("perawise-flash")?.includes("restored"));
  await unmount(); await mount("/");
  eq([ctx.tx.transactions.length, ctx.sav.goals.length, ctx.sav.netWorth, ctx.set.defaultPaymentMethod], [2, 1, netBefore, "gcash"], "restored data is live, balances identical to before");
  check("success notification after reload", text().includes("Backup restored"));

  // delete all
  await goto("Settings"); await click(byText("Delete all data"));
  const del = byText("Delete everything"); check("delete is disabled until confirmed", del.disabled);
  await type($("input", dialog()), "delete"); check("confirmation is case-sensitive", byText("Delete everything").disabled);
  await type($("input", dialog()), "DELETE"); await click(byText("Delete everything"));
  eq(reloads, reloadsBefore + 2, "app reloads after deleting");
  await unmount(); await mount("/");
  eq([ctx.tx.transactions.length, ctx.sav.goals.length, ctx.rec.rules.length, ctx.set.openingBalanceCents, ctx.set.defaultPaymentMethod], [0, 0, 0, 0, "gcash"], "financial data gone, preferences kept");
  check("empty dashboard, no invented numbers", text().includes("No transactions yet") && text().includes("₱0.00") && !text().includes("NaN"));
  check("confirmation message shown", text().includes("All financial data was deleted"));
});

await test("Navigation, keyboard access and mobile layout", async () => {
  await mount("/");
  const links = $$("aside nav a").map((a) => a.textContent.trim());
  eq(links, ["Dashboard", "Transactions", "Income", "Expenses", "Budget", "Savings Goals", "Analytics", "Calendar", "Recurring"], "all sections are in the sidebar");
  check("skip link is the first focusable element", $("a[href='#main-content']")?.textContent.includes("Skip to main content"));
  for (const label of [...links, "Settings"]) {
    await goto(label);
    const h1 = $("h1")?.textContent ?? "";
    check(`"${label}" opens its page`, h1.length > 0 && document.title.startsWith(label), `${h1} | ${document.title}`);
    check(`"${label}" moves focus to the content`, document.activeElement?.id === "main-content");
    const unnamedButtons = $$("button").filter((b) => !b.textContent.trim() && !b.getAttribute("aria-label") && !b.getAttribute("title"));
    const unlabeled = $$("input,select,textarea").filter((i) => i.type !== "hidden" && !i.getAttribute("aria-label") && !i.getAttribute("aria-labelledby") && !(i.id && $(`label[for="${i.id}"]`)) && !i.closest("label"));
    check(`"${label}" has no unnamed buttons or unlabeled fields`, unnamedButtons.length === 0 && unlabeled.length === 0, `${unnamedButtons.length} buttons, ${unlabeled.map((i) => i.outerHTML.slice(0, 60)).join(" | ")}`);
  }
  await act(async () => { w.history?.pushState?.({}, "", "/"); });
  // mobile drawer
  const menu = $('button[aria-label="Open menu"]'); check("mobile menu button exists", !!menu && $("header").className.includes("lg:hidden") && $("aside").className.includes("hidden"));
  await click(menu); const drawer = $('[aria-label="Navigation menu"]');
  check("drawer opens with every link and moves focus into it", !!drawer && $$("a", drawer).length === 10 && drawer.contains(document.activeElement));
  await act(async () => document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  check("Escape closes the drawer and returns focus to the menu button", !$('[aria-label="Navigation menu"]') && document.activeElement === menu);
  await click(menu); await click($$("a", $('[aria-label="Navigation menu"]')).find((a) => a.textContent.trim() === "Budget"));
  check("choosing a link in the drawer navigates and closes it", $("h1").textContent === "Budget" && !$('[aria-label="Navigation menu"]'));
  // modal keyboard behavior
  await goto("Transactions"); await click(byText("Add transaction")); check("dialog takes focus", dialog().contains(document.activeElement));
  await act(async () => document.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }))); check("Escape closes dialogs", !dialog());
});

await test("Long histories stay fast", async () => {
  seedTx(Array.from({ length: 2000 }, (_, i) => mkTx(`t${i}`, "expense", 1000 + i, addD(today, -(i % 300)), { createdAt: i })));
  const t0 = performance.now(); await mount("/transactions"); const ms = performance.now() - t0;
  const rows = () => $$("main ul li").length;
  eq(rows(), 50, "only the first 50 rows are rendered"); check("'Show more' offers the rest", text().includes("Show more (1950 remaining)"));
  await click(byText("Show more")); eq(rows(), 100, "next page of rows");
  check(`2,000 transactions render in under 4 s (took ${ms.toFixed(0)} ms)`, ms < 4000);
});

await test("Analytics and dashboard render with real data and export", async () => {
  seedTx([mkTx("a", "income", 2000000, today), mkTx("b", "expense", 500000, today, { category: "food-drinks" })]);
  seed("perawise-budgets", { version: 1, months: { [month]: { totalCents: 1000000, categories: { "food-drinks": 400000 }, carriedFrom: null, updatedAt: 1 } } });
  await mount("/analytics"); await waitFor(() => text().includes("Budget vs Actual"), "charts");
  check("key figures", text().includes("Total Monthly Expenses") && text().includes("₱5,000.00") && text().includes("₱15,000.00"));
  check("insights come from the data", text().includes("Food and Drinks is your biggest expense") && text().includes("50% of budget used"));
  await click(byText("Export CSV")); await waitFor(() => downloads.length === 1, "report csv");
  check("report CSV downloads", /^perawise-report-.*\.csv$/.test(downloads[0].name) && (await blobText(downloads[0])).includes("Food and Drinks"));
  await click(byText("Export PDF")); await waitFor(() => downloads.length === 2 || text().includes("Could not create the PDF"), "report pdf", 15000);
  check("report PDF downloads", /\.pdf$/.test(downloads[1]?.name ?? "") && (await downloads[1].blob.arrayBuffer().then((b) => new TextDecoder().decode(new Uint8Array(b).slice(0, 5)))) === "%PDF-");
  for (const label of ["Previous month", "Last 3 months", "Last 6 months", "Current year", "Custom range", "Current month"]) { await click($$('[role=radio]').find((b) => b.textContent.trim() === label)); await settle(2); check(`period "${label}" renders without NaN`, !text().includes("NaN") && !text().includes("undefined")); }
  await goto("Dashboard"); await waitFor(() => text().includes("Income vs Expenses") || text().includes("No data to chart"), "dashboard charts");
  check("dashboard totals", text().includes("₱15,000.00") && !text().includes("NaN"));
});

await test("Unknown addresses and corrupted storage are handled", async () => {
  storage.setItem("perawise-transactions", "{broken"); storage.setItem("perawise-budgets", "[1,2"); storage.setItem("perawise-savings", '{"goals":"x"}'); storage.setItem("perawise-recurring", "null"); storage.setItem("perawise-settings", "42"); storage.setItem("perawise-categories", '{"custom":7}');
  await mount("/does-not-exist");
  check("redirects to the dashboard", $("h1")?.textContent.includes("Welcome") && document.title.startsWith("Dashboard"));
  check("corrupted data is set aside and the app still works", ctx.tx.transactions.length === 0 && [...Array(storage.length).keys()].some((i) => storage.key(i).startsWith("perawise-transactions-corrupt")));
});

check("no console errors or warnings during normal use", problems.length === 0, "\n       " + problems.slice(0, 8).join("\n       "));
await vite.close();
process.exit(finish() ? 0 : 1);








