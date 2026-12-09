# CLAUDE.md: Rules for AI development assistants

Claude (or any AI) is a **development tool only**. It must never become part of the running app.

## Non-negotiable rules
- No runtime AI: no chatbot, model calls, AI SDKs, or AI-dependent features.
- No paid APIs, subscriptions, cloud databases (no Firebase/Supabase), analytics, or telemetry.
- Offline-first: the app must be fully usable with no internet after installation.
- All data stays on the user's computer. Never transmit financial data.
- All images, 3D models, fonts and assets are bundled locally. No CDN at runtime.
- Free/open-source, permissively licensed dependencies only; record licenses.
- Never store passwords, card numbers, PINs or authentication secrets.
- Accounting accuracy first: integer paise (i64), never floating point for stored money.
- Ask before any destructive database change. Back up before restore or migration.

## Working style
- Follow PROJECT.md as the primary product specification.
- Work in small stages. Do not start the next stage until the owner confirms the current one works.
- Give complete files with exact paths, never partial snippets.
- Test every major feature; give verification steps after every stage.
- No placeholder buttons or fake functionality in the final product.
- Keep README.md, DEVELOPMENT.md, TASKS.md and CHANGELOG.md updated.
- Explain major architectural decisions before making them.

## Stack
Tauri 2, React, TypeScript, Vite, plain CSS, Three.js + React Three Fiber (from Stage 4),
SQLite via Rust (rusqlite). All accounting logic lives in Rust.