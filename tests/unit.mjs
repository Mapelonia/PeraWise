// Unit tests for money maths, validation, CSV, backup and security handling. No browser needed.
import { MemoryStorage, check, eq, finish, group, mkTx, startVite } from "./helpers.mjs";

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();
const vite = await startVite();
const L = (p) => vite.ssrLoadModule(p);
const [V, F, Calc, B, Sv, R, An, Pd, Cat, Csv, TCsv, Bk, Usage, SetCtx, TxCtx] = await Promise.all([
  "validation", "format", "calculations", "budget", "savings", "recurring", "analytics", "periods", "../config/categories", "csv", "transactionsCsv", "backup", "categoryUsage", "../context/SettingsContext.jsx", "../context/TransactionsContext.jsx",
].map((m) => L(m.startsWith("../") ? `/src/${m.slice(3)}` : `/src/lib/${m}${m.endsWith(".jsx") ? "" : ".js"}`)));
const today = F.toISODate();
const reset = () => { localStorage.clear(); Cat.applyCategoryConfig(Cat.EMPTY_CATEGORY_CONFIG); B.configureThresholds(70, 90); };

group("Amounts and dates are validated");
for (const [input, cents] of [["1,250.5", 125050], ["₱ 99", 9900], ["0.01", 1], ["0", 0], ["-5", null], ["abc", null], ["1.234", null], ["", null], [".5", null], ["10.", null], ["1e3", null], ["99999999999.99", null]]) {
  const out = V.parseAmountToCents(input);
  eq(out === null || out <= V.MAX_CENTS ? out : null, cents === null || cents > V.MAX_CENTS ? null : cents, `amount "${input}"`);
}
eq(V.parseSignedAmountToCents("-1,500.25"), -150025, "signed amount");
check("invalid calendar dates rejected", !V.isValidISODate("2025-02-30") && !V.isValidISODate("2025-13-01") && !V.isValidISODate("") && !V.isValidISODate("2025-1-1") && V.isValidISODate("2024-02-29") && !V.isValidISODate("2023-02-29"));
const base = { type: "expense", amount: "10", category: "bills", date: "2025-03-01", paymentMethod: "cash", description: "" };
eq(Object.keys(V.validateTransaction({ type: "expense", amount: "", category: "", date: "", paymentMethod: "", description: "" }).errors).sort(), ["amount", "category", "date", "paymentMethod"], "required fields reported");
eq(Object.keys(V.validateTransaction({ ...base, category: "salary" }).errors), ["category"], "category must match type");
eq(Object.keys(V.validateTransaction({ ...base, description: "x".repeat(121) }).errors), ["description"], "description length capped");

group("Totals, balance and period maths use whole centavos");
const now = new Date(2025, 0, 15);
const cur = Pd.resolvePeriod({ preset: "current" }, now);
const tx = [mkTx("a", "income", 1000000, "2024-12-31"), mkTx("b", "expense", 250050, "2024-12-31"), mkTx("c", "income", 500000, "2025-01-01"), mkTx("d", "expense", 100001, "2025-01-31"), mkTx("e", "expense", 99999, "2025-02-01"), mkTx("f", "income", 1, "2025-01-15")];
let s = Calc.summarize(tx, 200000, cur);
eq([s.totalIncome, s.totalExpense, s.balance], [1500001, 450050, 200000 + 1500001 - 450050], "balance = opening + income - expenses");
eq([s.periodIncome, s.periodExpense, s.periodNet], [500001, 100001, 400000], "month boundaries inclusive (1st and 31st)");
eq(Calc.summarize([mkTx("x", "expense", 10, "2025-01-01"), mkTx("y", "expense", 20, "2025-01-01")], 0, cur).periodExpense, 30, "0.10 + 0.20 is exact");
const series = Calc.monthlySeries(tx, 200000, "2024-12-01", "2025-02-28");
eq(series.reduce((a, r) => a + r.income, 0), 1500001, "monthly buckets count each transaction once");
eq(series.map((r) => r.balance), [200000 + 749950, 200000 + 749950 + 400000 + 0 + 0, 200000 + 749950 + 400000 - 99999].map((v, i) => (i === 1 ? 200000 + 749950 + 400000 : v)), "running balance");

group("Budgets: levels, thresholds, zero limits, monthly rollover");
const lv = (limit, spent) => B.budgetStatus(limit, spent).level;
eq([lv(10000, 6999), lv(10000, 7000), lv(10000, 8999), lv(10000, 9000), lv(10000, 10000), lv(10000, 10001)], ["ok", "warning", "warning", "danger", "danger", "over"], "default 70% / 90% bands");
eq(B.budgetStatus(10000, 6999).percent, 69, "percent rounds down");
B.configureThresholds(50, 80);
eq([lv(10000, 4999), lv(10000, 5000), lv(10000, 8000)], ["ok", "warning", "danger"], "custom thresholds apply");
B.configureThresholds(70, 90);
eq(B.budgetStatus(0, 500), { hasLimit: true, limit: 0, spent: 500, remaining: -500, overBy: 500, percent: null, level: "over" }, "zero limit: no division by zero");
eq(B.budgetStatus(null, 500).level, "none", "no limit set");
const months = { "2025-01": { totalCents: 1000, categories: { bills: 300 }, carriedFrom: null }, "2025-02": { totalCents: null, categories: {}, carriedFrom: null } };
const rolled = B.rollover(months, "2025-03");
eq([rolled["2025-03"].totalCents, rolled["2025-03"].carriedFrom], [1000, "2025-01"], "new month copies the latest real budget");
eq(rolled["2025-01"], months["2025-01"], "earlier months are preserved");
eq(B.rollover(rolled, "2025-03"), rolled, "rollover happens once");
eq(SetCtx.validThresholds(70, 90) && !SetCtx.validThresholds(90, 70) && !SetCtx.validThresholds(5, 90) && !SetCtx.validThresholds(70, 101) && !SetCtx.validThresholds(70.5, 90), true, "threshold validation");

group("Savings are transfers: net worth never changes");
const goal = (entries, o = {}) => ({ id: "g", name: "Laptop", targetCents: 100000, targetDate: "2090-01-01", completed: false, entries, ...o });
const tx2 = [mkTx("i", "income", 100000, today), mkTx("e", "expense", 30000, today)];
const before = Sv.financialPosition(tx2, 50000, []);
const afterDeposit = Sv.financialPosition(tx2, 50000, [goal([{ type: "deposit", cents: 40000 }])]);
const afterWithdraw = Sv.financialPosition(tx2, 50000, [goal([{ type: "deposit", cents: 40000 }, { type: "withdrawal", cents: 15000 }])]);
eq([before.netWorth, afterDeposit.netWorth, afterWithdraw.netWorth], [120000, 120000, 120000], "net worth unchanged by saving or withdrawing");
eq([afterDeposit.available, afterDeposit.savings, afterWithdraw.available, afterWithdraw.savings], [80000, 40000, 95000, 25000], "available and savings move in opposite directions");
eq(Sv.goalStatus(goal([{ type: "deposit", cents: 99999 }]), today).percent, 99, "progress rounds down");
eq(Sv.goalStatus(goal([{ type: "deposit", cents: 5 }], { targetCents: 0 }), today).percent, null, "zero target: no division by zero");
eq(Sv.summarizeSavings([goal([{ type: "deposit", cents: 200000 }], { id: "a" }), goal([{ type: "deposit", cents: 10000 }], { id: "b" })], today).progress, 55, "over-saved goal can't hide another");

group("Recurring schedules: once per occurrence");
const rule = (o) => ({ id: "r", name: "Gym", type: "expense", amountCents: 1000, category: "bills", paymentMethod: "cash", frequency: "monthly", startDate: "2025-01-31", endDate: null, status: "active", lastGeneratedDate: null, ...o });
eq([0, 1, 2, 3].map((k) => R.occurrenceDate(rule({}), k)), ["2025-01-31", "2025-02-28", "2025-03-31", "2025-04-30"], "month-end dates don't drift");
eq(R.occurrenceDate(rule({ frequency: "yearly", startDate: "2024-02-29" }), 1), "2025-02-28", "leap day");
eq(R.planGeneration([rule({ startDate: "2025-01-05", lastGeneratedDate: "2025-02-05" })], "2025-03-10").items.map((i) => i.date), ["2025-03-05"], "only the missing occurrence is due");
eq(R.planGeneration([rule({ startDate: "2025-01-05", lastGeneratedDate: "2025-03-05" })], "2025-03-10").items, [], "already recorded: nothing due");
eq(R.planGeneration([rule({ startDate: "2025-01-05", status: "paused" })], "2025-03-10").items, [], "paused: nothing due");
eq(R.planGeneration([rule({ startDate: "2025-03-11" })], "2025-03-10").items, [], "future schedule: nothing recorded yet");

group("Categories can be customized safely");
reset();
Cat.applyCategoryConfig({ custom: { income: [], expense: [{ id: "ex-pets-abc123", label: "Pets" }] }, labels: { bills: "Utilities & Bills" } });
check("custom + renamed categories are applied in place", Cat.EXPENSE_CATEGORIES.some((c) => c.id === "ex-pets-abc123") && Cat.getCategory("expense", "bills").label === "Utilities & Bills");
eq(Object.keys(V.validateTransaction({ ...base, category: "ex-pets-abc123" }).errors), [], "custom category accepted by validation");
Cat.applyCategoryConfig(Cat.EMPTY_CATEGORY_CONFIG);
check("reset restores built-in names and removes custom ones", Cat.getCategory("expense", "bills").label === "Bills" && !Cat.EXPENSE_CATEGORIES.some((c) => c.custom));
const norm = Cat.normalizeCategoryConfig({ custom: { expense: [{ id: "__proto__", label: "x" }, { id: "ok-1", label: "  Pets\n" }, { id: "ok-2", label: "pets" }, { id: "bills", label: "Dup id" }, { id: "BAD ID", label: "y" }, { id: "ok-3", label: "" }], income: "nope" }, labels: { bills: "B2", "__proto__": "evil", constructor: "evil", salary: "<img src=x onerror=alert(1)>" } });
eq(norm.custom.expense, [{ id: "ok-1", label: "Pets" }], "bad ids, duplicates and empty names dropped");
eq(Object.keys(norm.labels).sort(), ["bills", "salary"], "labels only accepted for built-in ids");
eq(({}).evil, undefined, "prototype untouched");
eq(Usage.categoryUsage("expense", "bills", { transactions: [mkTx("a", "expense", 1, today)], rules: [rule({})], budgetMonths: { "2025-01": { categories: { bills: 5 } } } }).total, 3, "usage counts transactions, schedules and budgets");

group("Analytics are built from real records only");
const rep = An.buildAnalytics({ transactions: [], months: {}, goals: [], period: Pd.resolvePeriod({ preset: "current" }, now), todayISO: "2025-01-15" });
eq([rep.totals.count, rep.topCategory, rep.insights.some((i) => ["top-category", "spend-change", "net", "income-change"].includes(i.id))], [0, null, false], "empty data produces no invented insights");

group("CSV reading and writing");
eq(Csv.parseCsv('a,b\r\n"x,1","he said ""hi"""\r\n"line\nbreak",3\r\n\r\n'), [["a", "b"], ["x,1", 'he said "hi"'], ["line\nbreak", "3"]], "quotes, escapes, line breaks, blank lines");
eq(Csv.parseCsv("\uFEFFa;b\n1;2"), [["a", "b"], ["1", "2"]], "BOM and semicolon delimiter");
check("unclosed quote is rejected", (() => { try { Csv.parseCsv('a,b\n"oops,1'); return false; } catch (e) { return e instanceof Csv.CsvError; } })());
check("row limit enforced", (() => { try { Csv.parseCsv("a\n1\n2\n3", { maxRows: 2 }); return false; } catch (e) { return e instanceof Csv.CsvError; } })());

group("Transaction CSV: export, import, duplicates, errors");
reset();
const exportTx = [mkTx("t1", "expense", 12345, "2025-03-02", { category: "food-drinks", description: '=HYPERLINK("http://evil")', paymentMethod: "gcash" }), mkTx("t2", "income", 2000000, "2025-03-01", { category: "salary", description: "Pay, March", paymentMethod: "bank-transfer" })];
const csv = TCsv.buildTransactionsCsv(exportTx);
check("export starts with BOM and header", csv.startsWith("\uFEFF\"Date\",\"Type\""));
check("formulas are neutralized in the file", csv.includes("\"'=HYPERLINK("));
let imp = TCsv.parseTransactionsCsv(csv, { existing: [] });
eq([imp.summary.newCount, imp.summary.errors, imp.summary.duplicates], [2, 0, 0], "export can be imported back");
eq(imp.rows.find((r) => r.data.amountCents === 12345).data, { date: "2025-03-02", type: "expense", amountCents: 12345, category: "food-drinks", description: '=HYPERLINK("http://evil")', paymentMethod: "gcash" }, "round trip restores every field, including the guarded text");
imp = TCsv.parseTransactionsCsv(csv, { existing: exportTx });
eq([imp.summary.newCount, imp.summary.duplicates], [0, 2], "re-importing the same file adds nothing");
const twice = "Date,Type,Category,Description,Payment Method,Amount\n2025-03-01,expense,Bills,Coffee,Cash,100\n2025-03-01,expense,Bills,Coffee,Cash,100\n";
imp = TCsv.parseTransactionsCsv(twice, { existing: [mkTx("e", "expense", 10000, "2025-03-01", { description: "Coffee" })] });
eq([imp.summary.newCount, imp.summary.duplicates], [1, 1], "two identical legitimate rows: only the one already saved is a duplicate");
const messy = ["Date,Type,Category,Description,Payment Method,Amount", "2025-02-30,expense,Bills,x,Cash,10", "2025-03-01,expense,Bills,x,Cash,abc", "2025-03-01,transfer,Bills,x,Cash,10", "2025-03-01,expense,Bills,x,Cash,0", "2025-03-01,expense,Bills,x,Cash,-5", ",expense,Bills,x,Cash,10", "03/01/2025,expense,Bills,x,Cash,10", "2025-03-01,expense,Mystery,x,Barter,1,000", '2025-03-01,income,,"₱1,250.50 salary",,"₱1,250.50"'].join("\n");
imp = TCsv.parseTransactionsCsv(messy, { existing: [], defaultMethod: "maya" });
eq(imp.rows.map((r) => r.status), ["error", "error", "error", "error", "error", "error", "error", "new", "new"], "invalid dates, amounts and types are rejected row by row");
const lenient = imp.rows[8].data; eq([lenient.amountCents, lenient.category, lenient.paymentMethod], [125050, "other-income", "maya"], "peso signs and commas parsed; blanks use fallbacks");
eq(imp.rows[7].data.category, "others", "unknown category falls back with a warning");
const signed = TCsv.parseTransactionsCsv("Date,Amount,Description\n2025-03-01,-250.75,Taxi\n2025-03-02,500,Refund", { existing: [] });
eq(signed.rows.map((r) => [r.data.type, r.data.amountCents]), [["expense", 25075], ["income", 50000]], "without a Type column the sign decides");
for (const [name, text] of [["missing columns", "Foo,Bar\n1,2"], ["empty file", ""], ["header only", "Date,Amount\n"]]) check(`rejects ${name}`, (() => { try { TCsv.parseTransactionsCsv(text, {}); return false; } catch (e) { return e instanceof Csv.CsvError; } })());
check("cleans control characters and long text", (() => { const r = TCsv.parseTransactionsCsv(`Date,Amount,Description\n2025-03-01,5,"${"x".repeat(300)}\u0007bell"`, {}); return r.rows[0].data.description.length === 120 && r.summary.warnings === 1; })());

group("Backups: round trip, encryption, integrity, malformed files");
reset();
const state = {
  settings: { openingBalanceCents: 123456, defaultPaymentMethod: "gcash", budgetCarryOver: false, budgetWarningPct: 60, budgetDangerPct: 85 },
  categories: { custom: { income: [], expense: [{ id: "ex-pets-abc123", label: "Pets" }] }, labels: { bills: "Utilities" } },
  transactions: [mkTx("a", "expense", 5000, "2025-03-01", { category: "ex-pets-abc123" }), mkTx("b", "income", 90000, "2025-03-02")],
  budgets: { "2025-03": { totalCents: 100000, categories: { "ex-pets-abc123": 20000 }, carriedFrom: null, updatedAt: 1 } },
  savings: [{ id: "g1", name: "Laptop", targetCents: 5000000, targetDate: "2090-01-01", description: "", completed: false, completedAt: null, createdAt: 1, updatedAt: 1, entries: [{ id: "e1", type: "initial", cents: 100000, date: "2025-03-01", note: "", createdAt: 1 }] }],
  recurring: [rule({ id: "r1", startDate: "2025-03-05", lastGeneratedDate: "2025-03-05" })],
};
const data = Bk.buildBackupData(state);
const plain = await Bk.createBackup(data, { now: new Date(2025, 2, 10) });
let read = await Bk.readBackup(plain);
let validated = Bk.validateBackupData(read.data);
eq([validated.summary.transactions, validated.summary.goals, validated.summary.rules, validated.summary.budgetMonths, validated.summary.customCategories, validated.summary.skipped], [2, 1, 1, 1, 1, 0], "plain backup round trip");
eq(validated.stores.settings, state.settings, "settings preserved");
check("custom category in file is recognised during validation", validated.stores.transactions.some((t) => t.category === "ex-pets-abc123"));
check("validation leaves the live category list untouched", !Cat.EXPENSE_CATEGORIES.some((c) => c.id === "ex-pets-abc123"));
const enc = await Bk.createBackup(data, { passphrase: "correct horse" });
check("encrypted file hides the data", !enc.includes("Laptop") && !enc.includes("123456") && JSON.parse(enc).encrypted === true);
eq(await Bk.readBackup(enc), { needsPassphrase: true }, "encrypted backup asks for a passphrase");
const wrong = await Bk.readBackup(enc, { passphrase: "nope" }).catch((e) => e);
check("wrong passphrase is rejected without leaking details", wrong instanceof Bk.BackupError && /Wrong passphrase/.test(wrong.message));
eq(Bk.validateBackupData((await Bk.readBackup(enc, { passphrase: "correct horse" })).data).summary.transactions, 2, "right passphrase decrypts");
const fails = async (text, pattern, name, opts) => { const e = await Bk.readBackup(text, opts).then((r) => (r.data ? Bk.validateBackupData(r.data) : r)).catch((x) => x); check(name, e instanceof Bk.BackupError && pattern.test(e.message), String(e?.message ?? JSON.stringify(e))); };
const tampered = JSON.parse(plain); tampered.data.transactions[0].amountCents = 1;
await fails(JSON.stringify(tampered), /integrity/, "edited or damaged data fails the checksum");
await fails("{not json", /not valid JSON/, "garbage text rejected");
await fails("", /empty/, "empty file rejected");
await fails(JSON.stringify({ app: "Other", format: 1, data: {} }), /not a PeraWise/, "other apps' files rejected");
await fails(JSON.stringify({ app: "PeraWise", format: 99, data: {} }), /newer version/, "future format rejected");
await fails(JSON.stringify([1, 2, 3]), /not a PeraWise/, "wrong top-level type rejected");
await fails(JSON.stringify({ app: "PeraWise", format: 1, data: { transactions: "lots" } }), /transactions section/, "wrong section type rejected");
await fails(JSON.stringify({ app: "PeraWise", format: 1, data: {} }), /doesn't contain/, "empty data rejected");
await fails(JSON.stringify({ app: "PeraWise", format: 1, encrypted: true, kdf: { iterations: 999999999, salt: "AAAA" }, cipher: { iv: "AAAA" }, data: "AAAA" }), /damaged/, "absurd key-derivation cost rejected", { passphrase: "x" });
await fails("x".repeat(Bk.MAX_BACKUP_CHARS + 1), /too large/, "oversized file rejected");
const hostile = JSON.parse(`{"app":"PeraWise","format":1,"data":{"transactions":[{"id":"1","type":"expense","amountCents":100,"category":"bills","date":"2025-03-01","description":"<script>alert(1)</script>","paymentMethod":"cash","__proto__":{"polluted":true}},{"type":"expense","amountCents":-5,"date":"2025-03-01"},{"type":"hack","amountCents":5,"date":"2025-03-01"},{"type":"expense","amountCents":1.5,"date":"2025-03-01"},{"type":"expense","amountCents":100,"date":"2025-99-99"},null,42,"x"],"budgets":{"__proto__":{"totalCents":5},"2025-03":{"totalCents":1000},"bad":{"totalCents":1},"2025-13":{"totalCents":1}},"savings":[{"name":"","targetCents":1}],"recurring":[{"name":"x","frequency":"hourly"}]}}`);
const hv = Bk.validateBackupData(hostile.data);
eq([hv.summary.transactions, hv.summary.budgetMonths, hv.summary.goals, hv.summary.rules, hv.summary.skipped], [1, 1, 0, 0, 12], "invalid records are skipped, valid ones kept");
check("script text is kept as inert text, prototype not polluted", hv.stores.transactions[0].description.includes("<script>") && ({}).polluted === undefined && ({}).totalCents === undefined);
check("rejects more records than the limit", (() => { try { Bk.validateBackupData({ transactions: new Array(Bk.LIMITS.transactions + 1).fill(0) }); return false; } catch (e) { return e instanceof Bk.BackupError; } })());

group("Restoring and deleting data is all-or-nothing");
reset();
const store = new MemoryStorage();
store.setItem(TxCtx.STORAGE_KEY, "OLD");
Bk.writeStores(validated.stores, store);
check("restore writes every section", Bk.ALL_DATA_KEYS.every((k) => store.getItem(k) !== null));
eq(JSON.parse(store.getItem(TxCtx.STORAGE_KEY)).items.length, 2, "restored transactions saved");
const full = new MemoryStorage(); full.setItem(TxCtx.STORAGE_KEY, "KEEP");
let n = 0; const flaky = { getItem: (k) => full.getItem(k), removeItem: (k) => full.removeItem(k), setItem: (k, v) => { if (++n === 4) throw new Error("quota"); full.setItem(k, v); } };
check("a failed write rolls everything back", (() => { try { Bk.writeStores(validated.stores, flaky); return false; } catch (e) { return e instanceof Bk.BackupError && full.getItem(TxCtx.STORAGE_KEY) === "KEEP" && full.getItem("perawise-savings") === null; } })());
store.setItem("perawise-transactions-corrupt-1", "junk");
Bk.clearFinancialData(store);
const kept = JSON.parse(store.getItem(SetCtx.SETTINGS_KEY));
check("delete-all removes financial data and the opening balance", store.getItem(TxCtx.STORAGE_KEY) === null && store.getItem("perawise-savings") === null && store.getItem("perawise-recurring") === null && store.getItem("perawise-budgets") === null && store.getItem("perawise-transactions-corrupt-1") === null && kept.openingBalanceCents === 0);
check("delete-all keeps preferences and categories", kept.defaultPaymentMethod === "gcash" && kept.budgetWarningPct === 60 && store.getItem("perawise-categories") !== null);

group("Data saved under the old MyFinance name still works");
const Mig = await L("/src/lib/migrateStorage.js");
const legacy = new MemoryStorage();
legacy.setItem("myfinance-transactions", '{"version":1,"items":[]}');
legacy.setItem("myfinance-theme", "dark");
legacy.setItem("perawise-settings", "NEW");
legacy.setItem("myfinance-settings", "OLD");
legacy.setItem("other-app", "x");
eq(Mig.migrateLegacyKeys(legacy), 2, "old keys are moved");
check("moved data keeps its value, newer PeraWise data is not overwritten", legacy.getItem("perawise-transactions") === '{"version":1,"items":[]}' && legacy.getItem("perawise-theme") === "dark" && legacy.getItem("perawise-settings") === "NEW");
check("old keys are removed, other apps' keys untouched", legacy.getItem("myfinance-transactions") === null && legacy.getItem("myfinance-settings") === null && legacy.getItem("other-app") === "x");
eq(Mig.migrateLegacyKeys(legacy), 0, "running it again does nothing");
const oldBackup = JSON.parse(plain); oldBackup.app = "MyFinance";
eq(Bk.validateBackupData((await Bk.readBackup(JSON.stringify(oldBackup))).data).summary.transactions, 2, "backups made before the rename can be restored");

group("Performance with a large history");
const big = Array.from({ length: 20000 }, (_, i) => mkTx(`t${i}`, i % 5 === 0 ? "income" : "expense", 1000 + (i % 977), F.addDays("2023-01-01", i % 900), { category: ["bills", "food-drinks", "shopping", "transportation"][i % 4], createdAt: i }));
const TF = await L("/src/lib/transactionFilters.js");
const time = (fn) => { const t = performance.now(); const out = fn(); return [performance.now() - t, out]; };
const periodBig = Pd.resolvePeriod({ preset: "year" }, new Date(2025, 5, 1));
const [tAn, repBig] = time(() => An.buildAnalytics({ transactions: big, months: {}, goals: [], period: periodBig, todayISO: "2025-06-01" }));
const [tFilter] = time(() => TF.applyFilters(big, { ...TF.DEFAULT_FILTERS, search: "t19", type: "expense", sort: "highest" }));
const [tCsv] = time(() => TCsv.parseTransactionsCsv(TCsv.buildTransactionsCsv(big.slice(0, 9000)), { existing: big.slice(0, 500) }));
const [tSum] = time(() => Calc.summarize(big, 0, periodBig));
check(`analytics over 20,000 transactions < 400 ms (took ${tAn.toFixed(0)} ms)`, tAn < 400);
check(`search + filter + sort over 20,000 < 400 ms (took ${tFilter.toFixed(0)} ms)`, tFilter < 400);
check(`CSV export + validate 9,000 rows < 1500 ms (took ${tCsv.toFixed(0)} ms)`, tCsv < 1500);
check(`summary over 20,000 < 100 ms (took ${tSum.toFixed(0)} ms)`, tSum < 100);
check("big report totals are consistent", repBig.totals.income + repBig.totals.expense > 0 && repBig.trend.points.reduce((a, p) => a + p.expense, 0) === repBig.totals.expense);

await vite.close();
process.exit(finish() ? 0 : 1);

