# Accounting rules (implemented in Rust, tested in src-tauri/src/tests.rs)

Finance City is a manual bookkeeping tool. It is not a bank feed and not a statutory tax or
accounting system.

## Money
- Stored as signed 64-bit integer paise. No floating point anywhere in stored data or totals.
- Largest single amount or opening balance: 10^13 paise (Rs 100 billion).
- Typed amounts are parsed from text ("1,234.50", "₹12,34,567"). More than 2 decimal places
  is rejected, never rounded.
- Display: INR uses the rupee sign and Indian grouping (₹12,34,567.00).

## Balance
`balance = opening balance + payments + transfers in - expenses - transfers out`
Balances are always calculated from the transactions, never stored, so edits and deletes
cannot leave a stale balance.

## Transaction types
- payment: money in (income). Needs an income or "both" category.
- expense: money out. Needs an expense or "both" category.
- transfer_out / transfer_in: a linked pair between two of your own accounts.
  No category. Excluded from income and expense totals. Edited and deleted together.

## Rules enforced
- Amount greater than zero; description required; date must be a real calendar date
  (YYYY-MM-DD, years 1990 to 2100).
- A transaction cannot be dated before its account's opening date.
- Only Overdraft / Cash Credit accounts may have a negative balance. Any operation that would
  push another account type below zero is rejected and rolled back.
- Archived accounts are read-only. They are left out of the active combined balance and the
  default summaries, and their history is kept.
- An account that has transactions can only be archived, never deleted.
- Identical entries (same account, type, date, amount, description) need confirmation.
- Default categories cannot be renamed or deleted. Custom categories can, if unused.
- Every change runs in a database transaction: it fully succeeds or changes nothing.

## Integrity check
Verifies the SQLite structure, that every transfer matches its partner (amount, date, accounts),
that no non-transfer has a transfer link, and that no non-overdraft account is negative.

## Architecture decisions
1. All money logic is in Rust using i64 paise; the UI never computes stored balances.
2. Balances are derived from transactions via SQL aggregates, never stored.
3. Transfers are two rows that reference each other (linked_transfer_id); they are excluded
   from income/expense and are edited and deleted together.
4. Backups are one versioned file: SQLite snapshot + manifest with checksum (Stage 7).
5. Migrations use PRAGMA user_version and run inside transactions; a newer database is refused.
6. Strict CSP and minimal Tauri capabilities; no HTTP/shell/updater plugins.
7. The 3D view is a presentation layer; every action also exists as accessible forms/lists.
8. Every write runs in a database transaction and is rolled back if any rule fails.