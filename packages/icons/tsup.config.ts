import { defineConfig } from "tsup";

// Declarations are emitted by `tsc -p tsconfig.build.json` (see build:pkg):
// tsup's dts step injects the deprecated `baseUrl` option, which TypeScript 6
// rejects.
export default defineConfig({
  clean: true,
  entry: {
    dom: "src/providers/dom/index.ts",
    index: "src/core/index.ts",
    react: "src/providers/react/index.tsx",
    vue: "src/providers/vue/index.ts",
  },
  external: ["react", "vue"],
  format: ["esm"],
  sourcemap: true,
  treeshake: true,
});
