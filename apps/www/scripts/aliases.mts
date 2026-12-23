import { fileURLToPath } from "node:url";

/**
 * Where the registry's files find what they import as `@/…`, for the ones the
 * TypeScript paths do not reach: a demo in plain JavaScript in the build, and
 * those of Vue and Svelte in the scan of the dependencies. Each says the same
 * as `paths` in `tsconfig.json`.
 */
const at = (path: string) =>
  fileURLToPath(new URL(`../src/registry${path}`, import.meta.url));

// A module of the engine, of webgl or of the models, `@/engine/analysis`.
const MODULE_IMPORT = /^@\/(engine|webgl|models)\/([a-z-]+)$/;
// A file of one, `@/engine/analysis/level`.
const MODULE_FILE_IMPORT = /^@\/(engine|webgl|models)\/([a-z-]+)\/([a-z-]+)$/;
// A primitive, `@/primitives/transport`.
const PRIMITIVE_IMPORT = /^@\/primitives\/([a-z-]+)$/;

export const REGISTRY_ALIASES = [
  { find: "@/registry", replacement: at("") },
  // A module is its index.
  { find: MODULE_IMPORT, replacement: at("/lib/$1/$2/index.ts") },
  { find: MODULE_FILE_IMPORT, replacement: at("/lib/$1/$2/$3.ts") },
  // A primitive is its core.
  { find: PRIMITIVE_IMPORT, replacement: at("/primitives/$1/core.ts") },
];
