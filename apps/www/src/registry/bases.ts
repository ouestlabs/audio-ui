import type { RegistryItem } from "shadcn/schema";

export const BASES: RegistryItem[] = [
  {
    dependencies: ["@ui-sdk/core", "@ui-sdk/react"],
    description:
      "Components for building accessible web apps, on the behaviors Audio UI's primitives share.",
    name: "ui-sdk",
    title: "UI SDK",
    type: "registry:style",
  },
];

export type Base = (typeof BASES)[number];
