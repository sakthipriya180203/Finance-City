# Third-party licenses

Finance City uses only permissively licensed open-source libraries. Direct dependencies are listed
here. Run `npm install` and see each package's LICENSE file in `node_modules` for the full texts.

| Package | Version checked | License | Used for |
|---|---|---|---|
| react, react-dom | 19.x | MIT | User interface |
| @tauri-apps/api, @tauri-apps/cli | 2.x | Apache-2.0 OR MIT | Desktop shell |
| three | 0.187 | MIT | 3D drawing (Stage 4) |
| @react-three/fiber | 9.8 | MIT | React renderer for three.js (Stage 4) |
| @react-three/drei | 10.7 | MIT | Camera controls and HTML signs in the town (Stage 4) |
| @types/three | 0.187 | MIT | Type definitions (development only) |
| vitest | 5.1 | MIT | Automated tests (development only) |
| vite, @vitejs/plugin-react, typescript | see package.json | MIT / Apache-2.0 | Build tools (development only) |
| rusqlite (bundles SQLite) | 0.37 | MIT (SQLite is public domain) | Database |

All 3D buildings, rooms, trees and lamps are drawn in code. No model, texture, font or image
files are used, and nothing is loaded from the internet at run time.

Stage 4 license audit (all packages installed for the 3D libraries): MIT, ISC, Apache-2.0,
BSD-3-Clause only. One development-only data package (caniuse-lite, CC-BY-4.0) is used by build
tools and is not shipped inside the app. The test tool vitest and its dependencies were not part
of that audit: re-run a license check before the Stage 8 release.