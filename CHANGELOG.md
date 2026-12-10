# Changelog

## [Unreleased]
### Added
- Stage 3: Home dashboard (combined balance, income, expenses, net, date-range presets,
  category breakdown), account add/edit/archive/restore/delete, account page with
  searchable and filterable history, payment/expense/transfer forms with edit, delete and
  duplicate confirmation, category management, business name editing, data-health card.
  Frontend formatting and date tests (vitest). Accessible native dialogs.

## Stage 2
- SQLite database (schema v1) in the OS user-data folder, versioned migrations with a safety
  copy before upgrading, accounting engine in Rust (accounts, payments, expenses, linked
  transfers, summaries, categories, search/filter, integrity check), integer-paise money,
  33 automated tests.

## Stage 1
- Tauri 2 + React + TypeScript + Vite scaffold, strict CSP, minimal capabilities,
  documentation skeleton.