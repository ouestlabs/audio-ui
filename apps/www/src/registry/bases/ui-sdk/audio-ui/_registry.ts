import type { RegistryItem } from "shadcn/schema";
import { UI_SDK } from "../../items";

const SDK = [`@ui-sdk/core@${UI_SDK}`, `@ui-sdk/react@${UI_SDK}`];

/** The audio items whose files name the behavior library, or follow its conventions. */
export const audioUi: RegistryItem[] = [
  {
    description:
      "What a menu item takes to run a command once it is chosen, with the pointer or the keys, selectProps(run), and to close its menu then, closeOnChoice: spread on the item.",
    files: [
      {
        path: "audio-ui/elements/menu-select.tsx",
        type: "registry:ui",
      },
    ],
    name: "menu-select",
    type: "registry:ui",
  },
  {
    description:
      "What a control of a value, such as a slider, takes to run a command once a change ends: commitProps(run), spread on the control.",
    files: [
      {
        path: "audio-ui/elements/value-commit.tsx",
        type: "registry:ui",
      },
    ],
    name: "value-commit",
    type: "registry:ui",
  },
  {
    dependencies: ["@audio-ui/icons", ...SDK, "class-variance-authority"],
    description:
      "A parameter's value as a field: type it, in its unit too (2k, 2 kHz), step it with the arrows (Shift for large steps, Alt for small), drag its label or unit to scrub it, sideways or up and down, or double click them to return to its default, with a unit, precision and steppers.",
    files: [
      {
        path: "audio-ui/elements/parameter-field.tsx",
        type: "registry:ui",
      },
    ],
    name: "parameter-field",
    registryDependencies: ["@shadcn/input-group"],
    type: "registry:ui",
  },
  {
    dependencies: [...SDK, "class-variance-authority"],
    description:
      "A rocker switch, as on a mixer or a synth: two sides, the one pressed down sunk into the panel, upright or laid down, with a switch's role and keyboard.",
    files: [
      {
        path: "audio-ui/elements/rocker-switch.tsx",
        type: "registry:ui",
      },
    ],
    name: "rocker-switch",
    type: "registry:ui",
  },
];
