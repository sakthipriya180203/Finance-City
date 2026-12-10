# Development guide

## Prerequisites (Windows 11)
- Node.js 24 and npm 11
- Git
- Rust (stable, MSVC toolchain) via rustup
- Microsoft C++ Build Tools ("Desktop development with C++")
- WebView2 runtime (already included in Windows 11)

Internet is needed only to download development dependencies. The finished app never uses it.

## Commands (run in the project root, C:\Projects\finance-city)
| Command | Purpose |
|---|---|
| `npm install` | Install JavaScript dependencies |
| `npm run typecheck` | TypeScript type check |
| `npm run build` | Type check and build the frontend into dist/ |
| `npm run tauri dev` | Run the desktop app in development mode |
| `npm run tauri build` | Build the Windows installer (Stage 8) |
| `cd src-tauri` then `cargo test` | Run all Rust tests |
| `cd src-tauri` then `cargo check` | Quick Rust compile check |

## First-time icon generation

## Structure
- `src/`: React + TypeScript frontend (UI only; no accounting logic)
- `src-tauri/migrations/`: numbered SQL schema files (never edit a shipped one)
- `src-tauri/src/`: Rust backend
  - `error.rs`, `dates.rs`, `money.rs`, `models.rs`: foundations
  - `migrations.rs`, `db.rs`: database opening, migrations, backup copy, integrity check
  - `business.rs`, `categories.rs`, `accounts.rs`, `transactions.rs`, `summary.rs`: accounting
  - `commands.rs`: the functions the frontend calls
  - `tests.rs`: accounting tests
- `docs/`: accounting rules and other documents
- `scripts/`: helper scripts

## Data location (Windows)
`%APPDATA%\com.financecity.desktop\finance-city.db`
Created on first start. A safety copy `finance-city.db.pre-migration-vN.bak` is written in the
same folder before any future schema upgrade.

## Frontend command reference (used from Stage 3)
Call with `invoke("name", { ... })` from `@tauri-apps/api/core`. Argument names are camelCase.
Errors arrive as `{ code, message }`, where code is one of validation, notFound, duplicate,
rule, database, io, migration.

get_app_info, run_integrity_check, parse_amount(input), get_business,
update_business(businessName, currencyCode), list_categories, add_category(name, kind),
rename_category(id, name), delete_category(id), list_accounts(includeArchived), get_account(id),
create_account(input), update_account(id, input), set_account_archived(id, archived),
delete_account(id), create_transaction(input), update_transaction(id, input),
delete_transaction(id), create_transfer(input), list_transactions(filter), get_summary(request)

## License policy
Only permissive licenses (MIT, Apache-2.0, BSD, ISC, MPL-2.0 where unavoidable). Keep a list of
dependency licenses in this file or a THIRD_PARTY_LICENSES file before release.