import type { Registry } from "shadcn/schema";

/** A ui component of this base: shadcn's base-nova serves every other one an item names. */
const ui_ = (
  name: string,
  title: string,
  description: string
): Registry["items"][number] => ({
  dependencies: ["@base-ui/react"],
  description,
  files: [
    {
      path: `ui/${name}.tsx`,
      target: `components/ui/${name}.tsx`,
      type: "registry:ui",
    },
  ],
  name,
  registryDependencies: [],
  title,
  type: "registry:ui",
});

export const ui: Registry["items"] = [
  // shadcn has no toolbar: every other ui component an item names, shadcn serves as it publishes it.
  ui_(
    "toolbar",
    "Toolbar",
    "A toolbar: buttons, groups and separators that share one tab stop and move with the arrow keys."
  ),
];
