import { expect, test } from "bun:test";
import { menuSections } from "@/lib/docs/content/frameworks";

test("the switcher lists the docs, then the layers, then the icons", () => {
  expect(menuSections().map((section) => section.id)).toEqual([
    "docs",
    "models",
    "engine",
    "registry",
    "icons",
  ]);
});
