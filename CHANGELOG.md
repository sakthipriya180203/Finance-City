# Changelog

## [Unreleased]
### Added
- Stage 5: 3D bank room on every account page with four looks matching the four building
  styles (wooden floor, panelled walls, window, bookshelf, plant, desk with lamp, ledger,
  nameplate, cup, calculator or laptop, wooden or leather chair), camera entrance animation,
  limited drag-to-look, "Replay entrance" button, camera fly-in from the town when a building
  is opened, animations skipped when the system asks for reduced motion, graceful fallback
  when 3D is unavailable. Tests for the animation maths and the room looks.

## Stage 4
- 3D miniature town (procedural buildings in four styles, road, fountain, lamps, trees),
  Town/List toggle, keyboard-accessible name signs, graceful fallback when 3D is unavailable,
  lazy loading of the 3D code. Third-party license list added.

## Stage 3
- Home dashboard (combined balance, income, expenses, net, date-range presets, category
  breakdown), account add/edit/archive/restore/delete, account page with searchable and
  filterable history, payment/expense/transfer forms with edit, delete and duplicate
  confirmation, category management, business name editing, data-health card. Frontend
  formatting and date tests (vitest). Accessible native dialogs.

## Stage 2
- SQLite database (schema v1) in the OS user-data folder, versioned migrations with a safety
  copy before upgrading, accounting engine in Rust (accounts, payments, expenses, linked
  transfers, summaries, categories, search/filter, integrity check), integer-paise money,
  33 automated tests.

## Stage 1
- Tauri 2 + React + TypeScript + Vite scaffold, strict CSP, minimal capabilities,
  documentation skeleton.