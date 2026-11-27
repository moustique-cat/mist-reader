import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/mist-reader/",
  build: {
    target: "es2022",
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
