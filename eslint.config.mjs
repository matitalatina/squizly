import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    rules: {},
  },
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "out/**",
      ".webpack/**",
      "src-tauri/**",
      "scripts/**",
      "*.js",
      "*.cjs",
      "*.mjs",
    ],
  },
);
