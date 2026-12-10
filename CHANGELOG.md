# Changelog

## [Unreleased]
### Added
- Stage 2: SQLite database (schema v1) created in the OS user-data folder, versioned
  migrations with a safety copy before upgrading, accounting engine in Rust (accounts,
  payments, expenses, linked transfers, summaries, categories, search/filter, integrity
  check), integer-paise money handling with Indian grouping, automated tests,
  frontend commands, database facts and integrity-check button on the home screen.
- docs/ACCOUNTING_RULES.md.

## Stage 1
- Tauri 2 + React + TypeScript + Vite scaffold, Rust `get_app_info` command,
  strict CSP, minimal capabilities, documentation skeleton.