# PeraWise

PeraWise is a personal finance tracker for Philippine pesos (₱). You use it to record income and expenses, plan monthly budgets, save towards goals, schedule recurring payments, and see where your money goes.

It runs entirely in your web browser. There is no account, no server and no tracking: your records stay on your device.

*PeraWise was previously called MyFinance. Data and backups from MyFinance are picked up automatically (see [Renamed from MyFinance](#renamed-from-myfinance)).*

---

## Contents

1. [Quick start](#quick-start)
2. [Pages and features](#pages-and-features)
3. [Categories and payment methods](#categories-and-payment-methods)
4. [How the numbers are calculated](#how-the-numbers-are-calculated)
5. [Validation rules and limits](#validation-rules-and-limits)
6. [Your data: storage, backup and restore](#your-data-storage-backup-and-restore)
7. [Importing and exporting](#importing-and-exporting)
8. [Security and privacy](#security-and-privacy)
9. [Accessibility, responsiveness and performance](#accessibility-responsiveness-and-performance)
10. [Technology](#technology)
11. [Project structure](#project-structure)
12. [Architecture](#architecture)
13. [Testing](#testing)
14. [Deployment](#deployment)
15. [Renamed from MyFinance](#renamed-from-myfinance)
16. [Known limitations](#known-limitations)
17. [Troubleshooting](#troubleshooting)

---

## Quick start

**Requirements:** [Node.js](https://nodejs.org) 20.19 or newer (needed by Vite 8) and a modern browser (Chrome, Edge, Firefox or Safari).

```powershell
cd "C:\Users\Acer Nitro\Desktop\sample\myfinance"
npm install        # first time only
npm run dev        # starts the app
```

Open the address it prints, usually **http://localhost:5173**. Press `Ctrl + C` in the terminal to stop it.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server with live reload |
| `npm run build` | Builds the production version into `dist/` |
| `npm run preview` | Serves the built `dist/` folder locally |
| `npm test` | Runs all automated tests (about 2 minutes) |

> The project folder is still named `myfinance`. It can be renamed to `PeraWise` once no terminal or program has it open; nothing inside depends on the folder name.

---

## Pages and features

The sidebar lists every page. On phones and small tablets it becomes a slide-out menu opened with the ☰ button. The sidebar also has a light/dark toggle and a link to Settings.

### Dashboard

Your financial overview for a selected period.

- **Period selector:** Current month, Previous month, or Custom range. Every figure on the page updates when you change it.
- **Current Balance:** your net worth (opening balance + all income − all expenses), split into **Available** money and money **In savings**. An Edit link goes to the opening balance setting.
- **Total Income** and **Total Expenses:** all-time totals, with the amount for the selected period underneath.
- **Monthly Net Cash Flow:** income minus expenses for the period (green when positive, red when negative). It is titled "Net Cash Flow" for a custom range.
- **Total Savings:** money held in savings goals, the number of active and completed goals, and overall progress.
- **Monthly Budget:** budget, amount spent, remaining and a progress bar for the selected month. A custom range shows the current month's budget.
- **Budget alerts:** up to 3 warnings, with a link to see all of them.
- **Charts:**
  - *Monthly Income vs Expenses*: bar chart for the 6 months up to the selected month, or the exact custom range.
  - *Expenses by Category*: donut chart with a legend and percentages.
  - *Monthly Financial Trend*: line chart of net cash flow and running balance.
- **Recent Transactions:** the 5 newest records.
- **Savings Goals:** the 3 active goals with the nearest target dates.

### Transactions, Income and Expenses

These three pages work the same way. Income and Expenses show only their own type, and their Add button creates that type.

- **Add** a transaction: type, amount, category, date, payment method and an optional description.
- **Edit**, **view details** (including when it was added, last edited, and whether it came from a recurring schedule) and **delete** (always asks first).
- **Search** by description, category, payment method, amount or date.
- **Filter** by type, category and date: All time, Today, This week (Monday to Sunday), This month, This year, or Custom range.
- **Sort** by newest, oldest, highest amount or lowest amount.
- The header shows how many records match and their income and expense totals.
- Long lists show 50 rows at a time with a **Show more** button.
- Records created by a recurring schedule show a ↻ icon.

### Budget

Monthly spending limits, checked against your real expense transactions.

- Set, edit or remove a **monthly budget**. The card shows the limit, amount spent, remaining (or "Over by") and percent used.
- Set a **limit for any expense category**, including your own custom categories. Each row shows spent vs. limit, percent used and what is left or how far over.
- A note shows how much of the monthly budget is assigned to categories, and warns when category limits add up to more than the monthly budget.
- **Progress bar colors:** green below 70%, yellow from 70% to below 90%, red from 90%. The levels can be changed in Settings.
- **Alerts** appear at the warning level, at the limit level, and when a limit is exceeded. They cover the monthly budget and each category.
- **Month navigation:** browse past months and plan up to 12 months ahead. A **This month** button jumps back.
- **Monthly reset:** each month is its own budget period. When a new month starts, the most recent earlier budget is copied into it once (this can be turned off in Settings) and a notice says so. Spending always starts from ₱0 because it comes from that month's transactions.
- **Budget History:** every month with a budget, newest first, with its result. Earlier months are never changed by the monthly reset.

### Savings Goals

- **Create a goal** with a name, target amount, target date, optional initial savings and optional description. Suggestions: Emergency Fund, Laptop Fund, Travel Fund, Personal Savings.
- Each goal card shows the name, current savings, target, completion percentage, progress bar, remaining amount, target date and days left (or overdue).
- **Add money**, **Withdraw**, **History** (every deposit and withdrawal), **Edit**, **Delete**, **Complete** and **Reopen**.
- Completing a goal that hasn't reached its target asks for confirmation first.
- **Summary cards:** Total Savings, Active Goals, Completed Goals and overall Savings Progress.
- Goals are split into **Active** and **Completed** tabs.

Saving is a **transfer**, not an expense or income. See [Savings](#savings).

### Analytics

Insights and reports from your records for a chosen period.

- **Periods:** Current month, Previous month, Last 3 months, Last 6 months, Current year, Custom range. "Last 3/6 months" means the current month plus the months before it.
- **Key figures:** Total (Monthly) Expenses, Average Daily Spending, Highest Spending Category, (Monthly) Income and (Monthly) Net Cash Flow.
- **Charts:**
  - *Income vs Expenses*: per month, or per day when the period is within one month.
  - *Monthly Spending Trend*: expenses over time.
  - *Spending by Category*: donut chart.
  - *Budget vs Actual*: by category for a single month, or by month for longer periods. Bars over the limit are red.
  - *Savings Progress*: saved vs. target for each active goal (up to 8 shown).
- **Financial Insights:** rule-based messages generated from your data, for example the highest expense category, spending and income change compared with the previous period, the category with the biggest increase, budget use, categories over their limit, 3-month rising or falling trends, the highest spending month, savings progress and savings activity. An insight only appears when the data supports it; with no records you see "No transactions in this period".
- **Financial Summary:** total income, total expenses, net cash flow, budget performance, savings contributions, number of transactions and the top 5 expense categories.
- **Export** the report as **CSV** or **PDF**.

### Calendar

- A monthly calendar (weeks start on Sunday). On wide screens each day shows its income, expenses and net amount. On smaller screens it shows colored dots.
- **Indicators:** green dot = income, red dot = expense, ↻ = recorded from a schedule, hollow dot = scheduled but not yet recorded.
- Month totals (income, expenses, net cash flow) appear above the grid.
- **Select a date** to see its transactions, total income, total expenses and the day's balance change. You can view, edit and delete transactions there.
- **Add transaction** opens the form with the selected date filled in.
- Future dates list scheduled recurring items, labelled "Not recorded yet".
- Previous and next month buttons, plus a **Today** button.

### Recurring

Schedules that record a transaction for you each time one is due.

- **Create** a schedule with a name, type, amount, category, payment method, frequency (Daily, Weekly, Monthly, Yearly), start date and optional end date. Quick-start buttons: Subscription, Allowance, Bill, Other income, Other expense.
- **Edit**, **Pause / Resume** and **Delete** schedules. Each card shows the schedule in words (for example "Every month on the 31st (or the last day)"), its next date and when it last recorded.
- **Upcoming Transactions:** every scheduled occurrence in the next 60 days.
- **Summary:** active schedules and the expected income and expenses for the next 30 days.

See [Recurring transactions](#recurring-transactions) for exactly how recording works.

### Settings

- **Appearance:** Light, Dark or System (follows your device). System is the default.
- **Money:** opening balance (can be negative), default payment method for new transactions and schedules, and the currency (fixed to ₱ PHP).
- **Categories:** rename any category; add up to 20 custom categories per type; delete a custom category only when no transaction, schedule or budget uses it (you are told what uses it).
- **Budget preferences:** turn monthly carry-over on or off; set the warning and limit levels (warning 10–95%, limit higher than warning, up to 100%); reset to 70% / 90%.
- **Data management:** export transactions to CSV, import transactions from CSV, export financial reports (CSV or PDF) for any period, download a backup, restore a backup, delete all financial data.
- **Privacy and storage:** explains where data lives, shows record counts and storage used, and can ask the browser not to clear your data automatically.

---

## Categories and payment methods

**Income categories:** Allowance, Salary, Freelance Work, Side Hustle, Gifts, Other Income.

**Expense categories:** Food and Drinks, Transportation, School Expenses, Shopping, Subscriptions, Bills, Entertainment, Personal Care, Others.

**Payment methods:** Cash, GCash, Maya, Bank Transfer, Debit Card, Credit Card.

- Built-in categories can be renamed but not deleted. Renaming never changes existing records, because each record stores the category's internal id, not its name.
- Custom categories get a tag icon and their own chart color. Every category keeps the same color in every chart.

---

## How the numbers are calculated

All money is stored as **whole centavos** (₱12.50 is stored as 1250), so sums are exact and never drift because of rounding. Amounts are shown in Philippine peso format, for example ₱1,250.50.

### Balances

| Figure | Formula |
| --- | --- |
| Total Income | Sum of all income transactions |
| Total Expenses | Sum of all expense transactions |
| Current Balance (net worth) | Opening balance + Total Income − Total Expenses |
| In savings | Sum of what every savings goal currently holds |
| Available | Current Balance − In savings |
| Monthly / period income and expenses | Same sums, limited to the selected dates (both ends included) |
| Net Cash Flow | Period income − period expenses |
| Daily balance change (Calendar) | That day's income − that day's expenses |
| Average Daily Spending | Expenses from the period start up to today ÷ number of days elapsed |

- Each transaction belongs to exactly one day and one month, so monthly and daily breakdowns always add up to the totals.
- An invalid custom range shows "—" and an explanation rather than a misleading ₱0.
- Transactions you add by hand with a future date count immediately, like any other record.

### Budgets

- **Spent** = sum of that month's expense transactions (overall, or for one category).
- **Remaining** = limit − spent. **Usage %** = spent ÷ limit × 100, rounded down, so 69.9% is shown as 69% and the bar is still green.
- A zero or missing limit never divides by zero: no percentage is shown.
- Spending exactly equal to the limit counts as "Near limit", not "Over budget".
- Budgets never create their own expense records; they only read your transactions.

### Savings

Saving is a **transfer between your available money and a goal**:

- Adding money to a goal lowers Available and raises In savings by the same amount. Withdrawing does the opposite. **Net worth never changes**, and savings are never counted as income or expenses.
- A goal's current savings = initial savings + deposits − withdrawals.
- **Progress** = current savings ÷ target × 100 (rounded down). **Remaining** = target − current savings (never below zero).
- Overall progress counts each active goal up to its target, so over-saving one goal can't hide another that is behind.
- You can't add more than your Available balance, or withdraw more than a goal holds.
- Deleting a goal returns its savings to Available.
- Money stays in a completed goal until you withdraw it. When you spend it, withdraw it and record the purchase as an expense.

### Recurring transactions

- A schedule is only a plan. It creates a **real transaction on its due date** (when the date is today or earlier), and that transaction then counts everywhere: Dashboard, Income, Expenses, Budget, Analytics and Calendar.
- **Scheduled future items never affect balances, budgets or analytics** until they are recorded.
- Each occurrence is recorded **once**. Records are tagged with their schedule and due date, and only one record can exist per pair. Reloading, reopening the app and double-clicking Save don't create duplicates, and any duplicate found in saved data is removed when the app loads.
- If the app was closed on a due date, the missed occurrences are recorded the next time it opens.
- A new schedule starts from today or later. Nothing before today is back-filled.
- Editing a schedule applies to future occurrences only. Records already made stay as they are.
- Resuming a paused schedule skips the dates missed while it was paused.
- Deleting a schedule keeps the transactions it already recorded. Deleting one recorded occurrence doesn't bring it back.
- Monthly schedules on the 29th–31st fall on the last day of shorter months and return to the original day afterwards (Jan 31, Feb 28, Mar 31…). Yearly schedules on Feb 29 fall on Feb 28 in non-leap years.

### Analytics comparisons

- **Current month** is compared with the same number of days at the start of the previous month (for example "February 2025 (first 10 days)"), so the comparison is fair mid-month.
- **Previous month** is compared with the first days of the month before it, up to the same number of days.
- **Other ranges** are compared with the range of equal length just before them.
- Changes smaller than ±5% are described as "about the same".

---

## Validation rules and limits

| Field | Rule |
| --- | --- |
| Amount | Required. Numbers with up to 2 decimals; commas and a ₱ sign are accepted. Must be greater than zero and below ₱1,000,000,000. |
| Date | Required. Must be a real calendar date between 1900 and 2100 (for example 2025-02-30 is rejected). |
| Type, category, payment method | Required. The category must belong to the chosen type. |
| Transaction description | Optional, up to 120 characters. |
| Duplicate submissions | Clicking Save twice saves once. An identical transaction added within 10 seconds of another is refused with an explanation. |
| Opening balance | Any amount with up to 2 decimals, negative allowed. |
| Budget limit | Greater than zero. Use Remove to clear it. |
| Savings goal | Name up to 60 characters; target greater than zero; target date not in the past; initial savings no more than the target or your available balance; description up to 200 characters. |
| Deposit / withdrawal | Greater than zero; date not in the future; deposit ≤ available; withdrawal ≤ what the goal holds; note up to 100 characters. |
| Recurring schedule | Name up to 60 characters; start date not in the past; end date on or after the start. |
| Category name | 1–30 characters, unique within its type (not case-sensitive). |
| Budget alert levels | Whole numbers; warning 10–95%; limit level higher than warning, up to 100%. |

Every form shows errors next to the field, moves focus to the first problem, and keeps what you typed.

---

## Your data: storage, backup and restore

### Where data is kept

Everything is saved in the browser's `localStorage` for the address you open PeraWise on (for example `http://localhost:5173`). It survives refreshing and closing the browser.

| Key | Contents |
| --- | --- |
| `perawise-transactions` | Income and expense records |
| `perawise-budgets` | Monthly and category budget limits per month |
| `perawise-savings` | Savings goals and their deposit/withdrawal history |
| `perawise-recurring` | Recurring schedules |
| `perawise-settings` | Opening balance, default payment method, budget preferences |
| `perawise-categories` | Custom categories and renamed categories |
| `perawise-theme` | Light, dark or system |
| `perawise-last-backup` | Date of your last backup |

- Every record is checked when it is loaded. Invalid records are dropped and damaged values repaired, so a bad record can't break the app.
- If a whole section can't be read, it is **set aside** under `perawise-<name>-corrupt-<timestamp>` (never silently deleted) and a warning banner appears.
- If the browser can't save (storage full or blocked), you see a warning. Restores and imports are saved all at once or not at all.
- Open tabs stay in sync with each other.

### Backups

Settings › Data management › **Download backup** saves everything (settings, categories, transactions, budgets, savings goals, recurring schedules) to a file named like `perawise-backup-2025-03-10.json`.

- **Optional passphrase** (at least 8 characters): the file is encrypted on your device with AES-256-GCM, using a key derived by PBKDF2-SHA-256 with 310,000 iterations. The file name ends in `-encrypted`. A forgotten passphrase can't be recovered.
- Every backup contains a **SHA-256 checksum** of its data.

**File format** (unencrypted):

```json
{
  "app": "PeraWise",
  "format": 1,
  "exportedAt": "2025-03-10T08:00:00.000Z",
  "data": { "settings": {}, "categories": {}, "transactions": [], "budgets": {}, "savings": [], "recurring": [] },
  "checksum": "<sha-256 of data>"
}
```

An encrypted backup stores `encrypted: true`, the key-derivation settings, the salt and IV, and the encrypted payload instead of `data`.

### Restoring

Settings › Data management › **Restore backup**, then choose the file.

1. The file is checked: it must be a PeraWise (or MyFinance) backup, no larger than 25 MB, of a known format, and pass its checksum. Encrypted backups ask for the passphrase.
2. Every record is re-validated with the same rules the app uses. Invalid records are left out and counted.
3. A preview shows what will be restored (transactions, goals, schedules, budget months, custom categories, opening balance).
4. **Replace my data** writes everything at once. If saving fails part-way, the previous data is put back. The app then reloads and confirms.

Restoring **replaces** your current data; it doesn't merge. The dialog offers to download a backup of your current data first.

### Deleting all data

Settings › Data management › **Delete all data** requires typing `DELETE`.

- **Removed:** transactions, budgets, savings goals, recurring schedules, the opening balance, and any set-aside damaged data.
- **Kept:** theme, categories, default payment method and budget preferences.

The dialog offers to download a backup first.

---

## Importing and exporting

### Transactions CSV export

Settings › Data management › **Export CSV** downloads every transaction (oldest first) as `perawise-transactions-YYYY-MM-DD.csv`, with the columns:

```
Date, Type, Category, Description, Payment Method, Amount
```

The file includes a byte-order mark so Excel reads it as UTF-8, and text that starts with `=`, `+`, `-` or `@` is prefixed with `'` so spreadsheets can't run it as a formula.

### Transactions CSV import

Settings › Data management › **Import CSV**, then choose the file. A preview shows what will happen before anything is saved.

- **Required columns:** `Date` and `Amount`. **Optional:** `Type`, `Category`, `Description` (also `Note`, `Memo`, `Details`), `Payment Method` (also `Method`, `Payment`). Column names aren't case-sensitive.
- **Separators:** comma, semicolon or tab. Quoted values, quotes inside values and line breaks inside quotes are supported.
- **Dates:** `YYYY-MM-DD` or `YYYY/MM/DD`.
- **Amounts:** `1250.50`, `1,250.50`, `₱1,250.50` or `PHP 1250.50`. Without a Type column, a negative amount means an expense and a positive one means income.
- **Category and method:** matched by name (or id). Unknown or blank categories become *Other Income* or *Others*; unknown or blank methods use your default payment method, or Cash. These rows are counted as "Adjusted".
- **Rows that are skipped**, each with its row number and reason: invalid date, invalid or zero amount, unknown type.
- **Duplicates:** rows matching a saved record (same date, type, amount, category and description) are skipped by default. You can untick the option to import them anyway. Two identical rows in the file count separately, so genuine repeat purchases aren't lost.
- **Limits:** 5 MB and 10,000 rows per file.
- A file exported by PeraWise can be imported back without changes.

### Financial reports

From Analytics, or Settings › Data management › Financial reports, for any period:

- **CSV** (`perawise-report-<start>_to_<end>.csv`): period details, summary, budget performance, top expense categories, monthly or daily breakdown, budget vs. actual, savings goals, insights and every transaction in the period.
- **PDF** (`perawise-report-<start>_to_<end>.pdf`): the same sections as formatted tables, with page numbers. Amounts are written as "PHP 1,234.50" because the PDF's built-in font has no ₱ sign. The PDF doesn't include chart images.

---

## Security and privacy

- **No network use for your data.** There is no server, account, analytics or tracking. The only outside request is the Inter web font from Google Fonts; without it the app uses the system font.
- **Safe input handling.** Everything you type is displayed as plain text (React escapes it), so text such as `<script>` can't run. Names and descriptions are trimmed, length-limited and stripped of control characters.
- **Untrusted files are validated.** Backup and CSV files are size-checked, type-checked and rebuilt record by record. Files from other apps, damaged or edited backups, unknown formats, oversized files and records with impossible values are rejected. Special keys such as `__proto__` in a file can't alter the app.
- **Spreadsheet formula injection** is blocked in every CSV the app writes.
- **Confirmation before destructive actions:** deleting a transaction, goal, schedule or category; completing an unfinished goal; restoring a backup; deleting all data (type `DELETE`).
- **Storage is not encrypted.** Browser storage can be read by anyone who can use your browser profile. Don't use PeraWise on a shared computer account. Use passphrase-protected backups for copies you keep elsewhere.
- **Hosting:** serve the built app over HTTPS with security headers (see [Deployment](#deployment)).

---

## Accessibility, responsiveness and performance

**Accessibility**

- Everything works with the keyboard. A **Skip to main content** link is the first item on every page.
- Moving to a page puts focus on its content and updates the browser tab title (for example "Budget · PeraWise").
- Dialogs take focus, keep Tab inside them, close with `Esc`, and return focus to where you were. The mobile menu behaves the same way.
- Buttons and fields have accessible names; progress bars announce their percentage; errors and notifications are announced to screen readers.
- Animations are turned off for people who have "reduce motion" enabled.

**Responsive design**

- A fixed sidebar on large screens and a slide-out menu on smaller ones.
- Cards and charts rearrange from 1 to 5 columns depending on screen width. Dialogs open as bottom sheets on phones.

**Loading, empty and error states**

- Pages load on demand with a skeleton placeholder. Charts and the PDF library load only when needed.
- Every list and chart has an empty state that explains what will appear and how to start.
- If a page fails, an error screen offers "Try again" and "Reload" instead of a blank app. Your data isn't affected.
- Success and error notifications confirm every action.

**Performance**

- The first download is about 105 KB compressed. Each page, the chart library and the PDF library are separate files fetched only when used.
- Calculations are memoized and recomputed only when their data changes. Search text and number formatters are cached.
- With 20,000 test transactions, analytics and search each finish in under 0.4 seconds.

---

## Technology

| Purpose | Library |
| --- | --- |
| User interface | React 19 |
| Page routing | React Router 7 |
| Styling | Tailwind CSS 3 (navy blue, white and emerald green palette; class-based dark mode) |
| Icons | Lucide |
| Charts | Recharts 3 |
| PDF reports | jsPDF and jspdf-autotable |
| Build tool and dev server | Vite 8 |
| Tests | Node.js test scripts with jsdom (a simulated browser) |

Encryption, hashing and random ids use the browser's built-in Web Crypto API.

---

## Project structure

```
myfinance/                      (project folder; can be renamed to PeraWise)
├── index.html                  page shell; applies the saved theme before first paint
├── package.json                scripts and dependencies
├── vite.config.js              build configuration
├── tailwind.config.js          colors, fonts, shadows, animations
├── postcss.config.js
├── public/favicon.svg          browser tab icon
├── src/
│   ├── main.jsx                start-up: storage migration, providers, router
│   ├── App.jsx                 routes (each page loaded on demand)
│   ├── index.css               base styles and shared .card / .input classes
│   ├── config/
│   │   ├── app.js              app name and currency
│   │   ├── categories.js       categories, payment methods, chart colors, custom-category logic
│   │   └── navigation.js       sidebar items
│   ├── context/                one provider per kind of data (see Architecture)
│   ├── lib/                    logic with no user interface
│   │   ├── validation.js       amount, date and transaction rules
│   │   ├── format.js           peso, date and number formatting
│   │   ├── calculations.js     totals, monthly series, category breakdown
│   │   ├── periods.js          date-range presets
│   │   ├── transactionFilters.js  search, filter, sort
│   │   ├── budget.js           budget status, thresholds, monthly rollover
│   │   ├── savings.js          goal progress, net worth, available money
│   │   ├── recurring.js        schedule dates, due occurrences, upcoming list
│   │   ├── calendar.js         month grid and daily totals
│   │   ├── analytics.js        report figures, comparisons, budget vs. actual
│   │   ├── insights.js         rule-based insights
│   │   ├── csv.js              CSV reader and safe cell writer
│   │   ├── transactionsCsv.js  transaction export and import checking
│   │   ├── reportCsv.js        report CSV
│   │   ├── reportPdf.js        report PDF
│   │   ├── backup.js           backup create/read/validate/restore, delete all
│   │   ├── categoryUsage.js    what uses a category
│   │   ├── migrateStorage.js   moves data saved under the MyFinance name
│   │   └── runtime.js          file downloads and page reload
│   ├── components/             reusable UI, grouped by feature
│   │   ├── ui/                 Button, Card, Modal, Field, StatCard, EmptyState, ErrorBoundary…
│   │   ├── layout/             app shell, sidebar, logo, theme toggle
│   │   ├── dashboard/  transactions/  budget/  savings/
│   │   ├── analytics/  calendar/  recurring/  settings/  charts/
│   └── pages/                  one file per page
└── tests/
    ├── unit.mjs                logic, files and security checks
    ├── integration.mjs         the whole app driven like a user
    ├── helpers.mjs
    └── run.mjs                 runs both suites (npm test)
```

---

## Architecture

- **State lives in React context providers.** Each one owns one storage key, validates what it loads, saves after every change and listens for changes from other tabs. They are nested in this order, because later ones read earlier ones:

  `Theme → Toast → Categories → Settings → Transactions → Recurring → Savings → Budget → Router → App`

  - *Categories* comes first so every other provider validates against the current category list.
  - *Recurring* records due occurrences through *Transactions*.
  - *Savings* reads transactions and the opening balance to work out net worth and available money.
  - *Budget* reads the carry-over preference from *Settings*.

- **Pages and components only display data and call provider actions.** All calculations are plain functions in `src/lib/`, which keeps them testable and reusable across pages.
- **One source of truth:** expenses, budgets, analytics and the calendar all read the same transaction list. Nothing keeps a second copy, so nothing can be counted twice.

---

## Testing

```powershell
npm test
```

Runs 270 checks in about 2 minutes:

- **`tests/unit.mjs`** (104 checks): amount and date validation, centavo-exact totals, budget levels and thresholds, monthly rollover, savings transfers, recurring dates and duplicate prevention, custom categories, analytics with empty data, CSV parsing, transaction import and export, backup round trips, encryption, tamper detection, malformed and hostile files, all-or-nothing restore, delete-all, migration from MyFinance, and speed with 20,000 transactions.
- **`tests/integration.mjs`** (166 checks): renders the real app in a simulated browser and uses it like a person would, covering adding, editing, deleting, searching and filtering transactions; dashboard totals; budgets and alerts; savings deposits and withdrawals; recurring catch-up without duplicates; the calendar; every setting; CSV import and export; backup, encrypted backup, restore and delete-all; navigation, keyboard use and the mobile menu; long lists; analytics and report downloads; corrupted storage. It also fails if the app logs any error or warning.

The tests run in a simulated browser, so they don't check visual appearance. Check the layout, dark mode and mobile view in a real browser after visual changes.

---

## Deployment

```powershell
npm run build
```

This creates static files in `dist/`. Any static web host works (Netlify, Vercel, Cloudflare Pages, GitHub Pages, nginx, and so on).

1. **SPA fallback:** serve `index.html` for unknown paths so addresses like `/budget` work when reloaded.
   - Netlify: a file `public/_redirects` containing `/* /index.html 200`
   - nginx: `try_files $uri /index.html;`
   - Vercel and Cloudflare Pages handle this for single-page apps.
2. **HTTPS** and recommended headers:
   - `Content-Security-Policy` allowing scripts from `'self'` plus the hash of the inline theme script in `index.html`; styles from `'self' 'unsafe-inline' https://fonts.googleapis.com`; fonts from `https://fonts.gstatic.com`; images from `'self' data: blob:`.
   - `X-Content-Type-Options: nosniff`
   - `Referrer-Policy: no-referrer`

Data is tied to the web address. Moving from `localhost` to a hosted address starts with an empty app: download a backup first and restore it on the new address.

---

## Renamed from MyFinance

- On start-up, data saved under the old `myfinance-*` keys is moved to the matching `perawise-*` keys once. If both exist, the PeraWise copy is kept.
- Backups made while the app was called MyFinance can still be restored.
- The saved theme is applied correctly on the first load after the rename.

---

## Known limitations

- **One browser, one device.** There is no sync or cloud storage. Use backups to move data.
- **Browser storage limit.** Browsers usually allow about 5 MB per site, which is roughly tens of thousands of transactions. You'll see a warning if saving fails.
- **Clearing site data, private browsing, or uninstalling the browser** removes your records. Back up regularly; Settings shows the date of your last backup.
- **Peso only.** Other currencies aren't supported.
- **No receipts or attachments**, and no splitting one transaction across categories.
- **PDF reports** show amounts as "PHP" and don't include chart images.
- **Future-dated transactions you enter by hand** count in totals immediately (only recurring schedules wait for their date).

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm` is not recognized | Install Node.js 20.19 or newer, then open a new terminal. |
| `npm run dev` says the port is in use | Another copy is running. Stop it, or use the other address Vite prints. |
| The page is blank after an update | Refresh with `Ctrl + F5`. |
| My data is gone | Make sure you're on the same browser and the same address (for example `http://localhost:5173`, not `127.0.0.1:5173`). If you have a backup, restore it from Settings. |
| A warning says data couldn't be read | The damaged section was set aside, not deleted. Restore a backup, or continue fresh. |
| Import says "Date" and "Amount" columns are missing | The first row must be a header. Export your transactions once to see the expected format. |
| A backup won't restore | The message explains why: wrong file, wrong passphrase, damaged or edited file, or a newer format. |
| The folder can't be renamed | Close terminals and programs that have the folder open, then rename it. |
