/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // during development /api goes to the backend, so no CORS setup is needed locally
    proxy: { "/api": process.env.VITE_PROXY_TARGET ?? "http://localhost:4000" },
  },
  test: { environment: "jsdom", include: ["tests/**/*.test.{ts,tsx}"] },
});
