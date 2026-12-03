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
);
