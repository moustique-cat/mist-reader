import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import { defineConfig } from "eslint/config";

export default defineConfig(
  {
    ignores: [
      "dist",
      "tests/e2e/legacy",
      "playwright-report",
      "test-results",
      ".superpowers",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["src/**/*.ts"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: [
      "*.{js,ts,mjs}",
      "build/**/*.{js,ts}",
      "scripts/**/*.mjs",
      "tests/**/*.ts",
    ],
    languageOptions: { globals: globals.node },
  },
);
