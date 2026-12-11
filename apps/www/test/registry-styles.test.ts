import { expect, test } from "bun:test";
import {
  BUILT_STYLES,
  DEFAULT_STYLE,
  REMOVED_STYLE,
} from "@/lib/registry/core/styles";

test("the registry builds the ui-sdk base alone, in its eight looks", () => {
  expect(BUILT_STYLES).toHaveLength(8);
  expect(BUILT_STYLES.every((style) => style.startsWith("ui-sdk-"))).toBe(true);
  expect(BUILT_STYLES).toContain(DEFAULT_STYLE);
});

test("a style of the removed base is told apart from one the registry falls back for", () => {
  expect(REMOVED_STYLE.test("base-nova")).toBe(true);
  expect(REMOVED_STYLE.test("base-lyra")).toBe(true);
  for (const other of ["ui-sdk-nova", "new-york", "default", "base"]) {
    expect(REMOVED_STYLE.test(other)).toBe(false);
  }
});
