import js from "@eslint/js";
import ts from "typescript-eslint";
import compat from "eslint-plugin-compat";
export default ts.config(
  { ignores: ["dist/**", "node_modules/**"] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    ...compat.configs["flat/recommended"],
    files: ["src/**/*.ts"],
  },
  {
    files: ["src/cube/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["../ui/*", "../app"] }],
      "no-restricted-globals": ["error", "localStorage", "sessionStorage"],
      "no-restricted-properties": [
        "error",
        {
          object: "document",
          property: "querySelector",
          message: "Pass component inputs and callbacks from app.ts.",
        },
        {
          object: "document",
          property: "querySelectorAll",
          message: "Pass component inputs and callbacks from app.ts.",
        },
        {
          object: "window",
          property: "localStorage",
          message: "Storage belongs to the app.",
        },
        {
          object: "window",
          property: "sessionStorage",
          message: "Storage belongs to the app.",
        },
      ],
    },
  },
  {
    files: ["src/ui/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: ["../app", "../cube/*"] }],
    },
  },
  {
    files: ["src/cube/feedback-model.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: ["three", "../ui/*", "./*-renderer", "../app"] },
      ],
      "no-restricted-globals": [
        "error",
        "document",
        "window",
        "localStorage",
        "sessionStorage",
      ],
    },
  },
);
