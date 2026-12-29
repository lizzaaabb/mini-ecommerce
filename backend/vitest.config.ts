import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // the integration tests share one test database, so run files one after another
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
