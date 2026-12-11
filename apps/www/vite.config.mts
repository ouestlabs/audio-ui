import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import babel from "@rolldown/plugin-babel";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";
import { fumadocsMdx } from "fumadocs-mdx/vite";
import { defineConfig } from "vite";
import { hasDescendants } from "./scripts/has-descendants.mts";
import { prerenderPages } from "./scripts/site-paths.mts";

// The TanStack Start app, run on Cloudflare's runtime in dev as in production.
// It lives beside the Next.js app (src/app) until every route has moved.
// Changes on every build, so the registry's addresses are a new cache key on every deploy.
// The REST API and its catalog answer from the Worker, with their own headers:
// the crawler follows the docs' links to them, and must not bake them into files.
const WORKER_ONLY = /^\/(api|\.well-known\/api-catalog)(\/|$)/;

const deploymentId =
  process.env.GITHUB_SHA ??
  process.env.WORKERS_CI_COMMIT_SHA ??
  Date.now().toString(36);

// The day of the build, read in Node: the same string in the server's bundle and in the browser's (see menu-updates.ts).
const buildDay = new Date().toISOString().slice(0, 10);

const SDK_VARIANTS = [
  "menu-select",
  "parameter-field",
  "rocker-switch",
  "value-commit",
];
// What a demo of Vue, Svelte or the web imports a module of the engine, of webgl or of the models as.
const MODULE_IMPORT = /^@\/(engine|webgl|models)\/([a-z-]+)$/;
// A file of a model's module, `@/models/note-editor/bar`, as the TypeScript paths have it.
const MODEL_FILE_IMPORT = /^@\/models\/([a-z-]+)\/([a-z-]+)$/;
// What a demo of Vue, Svelte or the web imports a primitive as.
const PRIMITIVE_IMPORT = /^@\/primitives\/([a-z-]+)$/;
// Each entry of the icons, as its source in packages/icons: the deploy builds no dist of the package.
const ICON_SOURCES = {
  "@audio-ui/icons": "core/index.ts",
  "@audio-ui/icons/dom": "providers/dom/index.ts",
  "@audio-ui/icons/react": "providers/react/index.tsx",
  "@audio-ui/icons/vue": "providers/vue/index.ts",
};

export default defineConfig({
  // Tailwind's group-has variants, written so Chrome can tell what a :has() change touches: see has-descendants.mts.
  css: { postcss: { plugins: [hasDescendants()] } },
  define: {
    "import.meta.env.VITE_BUILD_DAY": JSON.stringify(buildDay),
    "import.meta.env.VITE_DEPLOYMENT_ID": JSON.stringify(deploymentId),
  },
  plugins: [
    // The console is not piped to the server: its stream stays open and the tab never reads as loaded.
    devtools({ consolePiping: { enabled: false } }),
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    fumadocsMdx(),
    svelte(),
    vue(),
    tailwindcss(),
    tanstackStart({
      // Every page is built to HTML once, here, and served as a static file: no Worker runs for a page.
      pages: prerenderPages(),
      prerender: {
        // knob.html, served at /knob: the address has no trailing slash, as the canonical one.
        autoSubfolderIndex: false,
        concurrency: 8,
        crawlLinks: true,
        enabled: true,
        failOnError: true,
        filter: ({ path }) => !WORKER_ONLY.test(path),
        retryCount: 2,
      },
    }),
    react(),
    // React Compiler: components and hooks memoized at build time, as the Next.js site had them.
    babel({ presets: [reactCompilerPreset()] }),
  ],
  // The source is public, so its maps can be too: served beside the chunks, they
  // let PostHog read an error's frames with no upload step. Only an open DevTools loads them.
  environments: { client: { build: { sourcemap: true } } },
  // Every route is an entry, so Vite finds all the dependencies at start, not one page at a time.
  optimizeDeps: {
    entries: ["src/router.tsx", "src/routes/**/*.tsx"],
  },
  resolve: {
    // The demos of Vue and Svelte are not read by the TypeScript paths the dependency scan uses.
    alias: [
      // The site is built on ui-sdk: the items that name a behavior library resolve to its variants.
      ...SDK_VARIANTS.map((name) => ({
        find: `@/components/audio-ui/${name}`,
        replacement: fileURLToPath(
          new URL(
            `./src/registry/bases/ui-sdk/audio-ui/elements/${name}.tsx`,
            import.meta.url
          )
        ),
      })),
      {
        find: "@/registry",
        replacement: fileURLToPath(new URL("./src/registry", import.meta.url)),
      },
      // A module of the engine, of webgl or of the models, `@/engine/analysis`, is its index, as the TypeScript paths have it.
      {
        find: MODULE_IMPORT,
        replacement: `${fileURLToPath(new URL("./src/registry/lib", import.meta.url))}/$1/$2/index.ts`,
      },
      {
        find: MODEL_FILE_IMPORT,
        replacement: `${fileURLToPath(new URL("./src/registry/lib/models", import.meta.url))}/$1/$2.ts`,
      },
      // A primitive, `@/primitives/transport`, is its core, as the TypeScript paths have it.
      {
        find: PRIMITIVE_IMPORT,
        replacement: `${fileURLToPath(new URL("./src/registry/primitives", import.meta.url))}/$1/core.ts`,
      },
      // The icons from every file, the plain-JS demos and the entries the TypeScript paths leave out (dom, vue) among them.
      ...Object.entries(ICON_SOURCES).map(([name, file]) => ({
        find: new RegExp(`^${name}$`),
        replacement: fileURLToPath(
          new URL(`../../packages/icons/src/${file}`, import.meta.url)
        ),
      })),
    ],
    dedupe: ["react", "react-dom"],
    tsconfigPaths: true,
  },
  server: { port: 4000 },
});
