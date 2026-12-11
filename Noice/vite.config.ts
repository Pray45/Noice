import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const tauriShim = path.resolve(__dirname, "./src/webShim/tauri.ts");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@tauri-apps/api/core": tauriShim,
      "@tauri-apps/api/app": tauriShim,
      "@tauri-apps/api/event": tauriShim,
      "@tauri-apps/api/window": tauriShim,
      "@tauri-apps/api/webview": tauriShim,
      "@tauri-apps/api/image": tauriShim,
      "@tauri-apps/plugin-http": tauriShim,
      "@tauri-apps/plugin-clipboard-manager": tauriShim,
      "@tauri-apps/plugin-opener": tauriShim,
      "@tauri-apps/plugin-global-shortcut": tauriShim,
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4000",
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: "dist",
    target: "es2022",
    chunkSizeWarningLimit: 4000,
  },
});
