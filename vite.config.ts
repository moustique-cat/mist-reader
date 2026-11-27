import { defineConfig } from "vitest/config";
import { inlineAssets } from "./build/inline-assets.ts";

export default defineConfig({
  base: "/mist-reader/",
  plugins: [inlineAssets()],
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
