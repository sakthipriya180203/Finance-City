# Finance City: Product Specification

Condensed from the "Business Finance Town" specification PDF (the primary spec) plus the owner's
decisions below. The app is named **Finance City**, identifier `com.financecity.desktop`.

## 1. Vision
A personal/business finance desktop app presented as a cozy isometric 3D miniature town. Each
bank account is a building. Underneath it is a conventional offline app: deterministic local code,
no AI at runtime.

## 2. Constraints
- No runtime AI, no paid APIs or subscriptions, no hosted services, no telemetry.
- Offline-first and portable (export/restore backup, documented backup workflow).
- Local data ownership in the OS user-data directory.
- Free/open-source tooling; document licenses.

## 3. Stack
Tauri 2, React + TypeScript, Vite, plain CSS, Three.js with React Three Fiber, SQLite (Rust).

## 4. Screens
- **Home (town):** isometric town, one selectable building per bank account with a nickname sign,
  paths, trees, lamps, central summary. Add / rename / archive account. Combined balance, total
  income, total expenses, date-range summary. Accessible list view alternative.
- **Bank interior:** account details (name, bank, type, opening balance, current balance, total
  credits, total debits); searchable/filterable history (date, description, category, amount,
  type); Add Payment and Add Expense; edit/delete with confirmation; date and category filters.
- **Desk:** wooden desk and chair as the visual anchor for Add Payment / Add Expense / History /
  Summary. Forms must work by keyboard without 3D.

## 5. Accounting rules
- Integer minor units (paise), never floating point for stored amounts.
- One business profile; currency code stored (default INR); Indian digit grouping.
- Balance = opening balance + payments - expenses + net transfers.
- Transfers create linked debit/credit rows and are excluded from income/expense totals.
- Validate required fields, positive amounts, dates, account selection.
- Edit/delete require confirmation and recalculate immediately.
- State clearly: manual bookkeeping tool, not a bank feed or statutory tax/accounting system.

## 6. Data model (minimum)
BusinessProfile, BankAccount, Transaction (payment / expense / transfer_in / transfer_out),
Category, AppSettings. Details are finalized in Stage 2.

## 7. Backup and restore
Single versioned `.bftbackup`-style file with the SQLite snapshot and metadata; validated restore
with preview and explicit confirmation; automatic safety backup before restore; CSV export; user
data lives outside the installation folder.

## 8. Visual direction
Cozy low-poly isometric miniature town, warm wooden interiors, soft lighting. Four bank building
variants and four desk/chair variants. Original, procedural assets; no copyrighted material.

## 9. Security
No network by default, no secrets stored, parameterized SQL, migrations, automated tests for
balances and transfers, backup before destructive operations.

## 10. Acceptance criteria
Works with Wi-Fi off; multiple accounts; payments/expenses update balances; transfers do not
inflate income/expense; history searchable, filterable, editable, exportable; backup restored on a
second computer; no API keys, cloud, AI SDK or telemetry; reproducible build from documented source.

## 11. Owner decisions (2026-12)
- One business, multiple bank accounts. Plain CSS. Procedural 3D first.
- Default categories: Sales, Rent, Salaries, Utilities, Travel, Purchases, Taxes, Maintenance,
  Others; custom categories allowed.
- Date format DD/MM/YYYY; INR with Indian grouping (e.g. ₹12,34,567.00).
- Account types: Current, Savings, Overdraft/Cash Credit, Cash. Negative balances allowed for
  Overdraft/Cash Credit accounts.
- Archived accounts are excluded from the active combined balance; their history is retained.
- Bank interior = camera fly-in to a separate interior scene.
- No backup password encryption initially.
- Target OS: Windows 11 first (second computer may also be Windows).

## 12. Definition of done
A usable offline desktop app with correct bookkeeping, a coherent 3D town interface, documented
build instructions, and a tested backup/restore. Portability is not claimed until a backup has
been restored on another computer.