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
  // shadcn's own, which also take the names the shared items are written with, those of the ui-sdk base.
  ui_(
    "dropdown-menu",
    "Dropdown menu",
    'A menu that opens from a button, with groups, checkboxes, radio choices and submenus. An item takes closeOnSelect, and the menu finalFocus="none".'
  ),
  ui_(
    "popover",
    "Popover",
    "Content in a floating panel that opens from a trigger. A trigger that renders an element other than a button is no native button."
  ),
  ui_(
    "slider",
    "Slider",
    "Adjusts a number or a range with draggable thumbs and keyboard controls. onValueCommit is called once a change ends."
  ),
  // shadcn has no toolbar.
  ui_(
    "toolbar",
    "Toolbar",
    "A toolbar: buttons, groups and separators that share one tab stop and move with the arrow keys."
  ),
];
