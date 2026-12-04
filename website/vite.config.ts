/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Relative base: the build works on GitHub Pages (any repository name),
// Vercel, Netlify or any static file host without further configuration.
// Routing uses the URL hash, so no server rewrites are needed.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  build: { target: "es2022", chunkSizeWarningLimit: 1200 },
  server: { port: 5173 },
  test: { environment: "node", include: ["tests/unit/**/*.test.ts"] },
});
