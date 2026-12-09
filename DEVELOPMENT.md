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
| `cd src-tauri` then `cargo test` | Run Rust tests |
| `cd src-tauri` then `cargo check` | Quick Rust compile check |

## First-time icon generation