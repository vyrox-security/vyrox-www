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
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vendored React Bits components. I keep them as upstream wrote them, so
    // updating means copying a file, and our lint rules aren't theirs. They
    // write "latest value" refs during render, which the React Compiler rules
    // flag but which is safe here: nothing reads those refs while rendering.
    "src/components/reactbits/**",
  ]),
]);

export default eslintConfig;
