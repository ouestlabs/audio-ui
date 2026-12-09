import type { Registry } from "shadcn/schema";

// shadcn publishes the ui components of the ui-sdk base itself. This is what
// it has none of: the toolbar.
export const ui: Registry["items"] = [
  {
    dependencies: ["@ui-sdk/core", "@ui-sdk/react"],
    description:
      "Buttons, groups and separators that share one tab stop and move with the arrow keys.",
    files: [
      {
        path: "ui/toolbar.tsx",
        target: "components/ui/toolbar.tsx",
        type: "registry:ui",
      },
    ],
    name: "toolbar",
    title: "Toolbar",
    type: "registry:ui",
  },
];
