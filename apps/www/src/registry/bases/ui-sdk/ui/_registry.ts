import type { Registry } from "shadcn/schema";

// shadcn publishes the ui components of the ui-sdk base itself. These are
// what it has none of (the toolbar), or what must be ui-sdk's own: its label
// is a bare <label>, which names no slider or radio group of ui-sdk.
export const ui: Registry["items"] = [
  {
    dependencies: ["@ui-sdk/core", "@ui-sdk/react"],
    description:
      "Names any control by htmlFor or by wrapping it, a slider or a radio group too, and a press on it reaches the control.",
    files: [
      {
        path: "ui/label.tsx",
        target: "components/ui/label.tsx",
        type: "registry:ui",
      },
    ],
    name: "label",
    title: "Label",
    type: "registry:ui",
  },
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
