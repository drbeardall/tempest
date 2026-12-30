import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "playwright-report/**",
    "test-results/**",
    "public/sw.js",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Built output of the static preview and of the mobile web export.
    "preview/dist/**",
    "mobile/dist/**",
    "mobile/dist-web/**",
    "mobile/dist-native/**",
    "mobile/.expo/**",
  ]),
]);

export default eslintConfig;
