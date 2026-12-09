import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite configuration for Finance City.
// The dev server port (1420) must match "devUrl" in src-tauri/tauri.conf.json.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      // Do not rebuild the frontend when Rust files change.
      ignored: ["**/src-tauri/**"],
    },
  },
});