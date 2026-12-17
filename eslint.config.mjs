import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Código heredado de las referencias de diseño: se mantiene tal cual para
    // no alterar el comportamiento visual actual. Refactor pendiente.
    files: [
      "src/components/home/design-2/**",
      "src/components/horizontal-scroll/**",
      "src/app/details-product/**",
      "src/components/layout/site-navigation.tsx",
      "src/lib/use-home-design-1-hero-run.ts",
    ],
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Skills y tooling de agentes (no son código del sitio):
    ".agents/**",
    "node_modules/**",
    // macOS AppleDouble en volúmenes externos:
    "**/._*",
    "**/__MACOSX/**",
    // Artefactos temporales de scraping/clonado:
    ".tmp-wb/**",
    ".archive/**",
    "public/assets/**",
    ".playwright-cli/**",
    "scripts/windbreaker/**",
  ]),
]);

export default eslintConfig;
