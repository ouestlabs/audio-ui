import { expect, test } from "bun:test";
import { builtItems, inBuiltFiles, uiNames, uiTags } from "./ui-tags";

/**
 * A menu item runs its command from `selectProps(run)` of
 * `@/components/audio-ui/menu-select`, each base's own: ui-sdk's menus call an
 * item's `onSelect` for the pointer and the keys, and its `onClick` for a
 * pointer's click alone; the other base's call `onClick` for both and never
 * `onSelect`. Either name written on the item misses the keys or the pointer
 * on one of them.
 */

// The items of the menus: DropdownMenuItem, ContextMenuCheckboxItem…
const MENU_ITEM = /^(?:DropdownMenu|ContextMenu|Menubar)\w*Item$/;
// An attribute of a tag, read where its own attributes are: `onClick=`, `onSelect=`.
const ON_CHOICE = /(?:^|\s)(onClick|onSelect)=/;

test("the registry runs a menu item from selectProps, never onClick or onSelect", () => {
  expect(builtItems.length).toBeGreaterThan(0);
  const written = inBuiltFiles((content) =>
    [
      ...uiTags(
        content,
        [...uiNames(content)].filter((name) => MENU_ITEM.test(name))
      ),
    ].flatMap((tag) => {
      const name = ON_CHOICE.exec(tag.attributes)?.[1];
      return name ? [`<${tag.name} ${name}>`] : [];
    })
  );
  expect(written).toEqual([]);
});
