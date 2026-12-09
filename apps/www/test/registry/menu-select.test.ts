import { expect, test } from "bun:test";
import { builtItems, inBuiltFiles, uiNames, uiTags } from "./ui-tags";

/**
 * shadcn's ui components are each base's own, as shadcn publishes them, and
 * the two bases name some props apart. ui-sdk's menus run an item's
 * `onSelect` for the pointer and the keys and its `onClick` for a click
 * alone, close on `closeOnSelect`, and its sliders commit on
 * `onValueCommit`; the Base UI base's run `onClick` for both, close on
 * `closeOnClick`, and commit on `onValueCommitted`. A name written on the
 * component works on one base alone: the registry spreads its variants'
 * instead, `selectProps(run)` and `closeOnChoice` of
 * `@/components/audio-ui/menu-select`, `commitProps(run)` of
 * `@/components/audio-ui/value-commit`.
 */

// The items of the menus: DropdownMenuItem, ContextMenuCheckboxItem…
const MENU_ITEM = /^(?:DropdownMenu|ContextMenu|Menubar)\w*Item$/;
// An attribute of a tag, written bare or with a value, read where its own attributes are.
const MENU_NAMES =
  /(?:^|\s)(onClick|onSelect|closeOnSelect|closeOnClick)(?=[\s=/>]|$)/;
const SLIDER_NAMES = /(?:^|\s)(onValueCommit|onValueCommitted)(?=[\s=/>]|$)/;

/** Each tag of the ui components `kept` names, with the first of `names` it writes. */
const written = (kept: (name: string) => boolean, names: RegExp) =>
  inBuiltFiles((content) =>
    [...uiTags(content, [...uiNames(content)].filter(kept))].flatMap((tag) => {
      const name = names.exec(tag.attributes)?.[1];
      return name ? [`<${tag.name} ${name}>`] : [];
    })
  );

test("the registry runs and closes a menu item through menu-select, never by a base's own names", () => {
  expect(builtItems.length).toBeGreaterThan(0);
  expect(written((name) => MENU_ITEM.test(name), MENU_NAMES)).toEqual([]);
});

test("the registry commits a slider through value-commit, never by a base's own names", () => {
  expect(written((name) => name === "Slider", SLIDER_NAMES)).toEqual([]);
});
