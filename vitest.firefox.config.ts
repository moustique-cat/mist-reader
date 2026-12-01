import { defineConfig } from "vitest/config";

// The extension in real Firefox: one browser per test file, files one at a time.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/firefox/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 60000,
    hookTimeout: 120000,
  },
});
