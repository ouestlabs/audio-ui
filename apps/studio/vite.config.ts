import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  // The registry's styled Vue elements ship as single-file components.
  plugins: [tailwindcss(), tanstackStart(), viteReact(), vue()],
});

export default config;
