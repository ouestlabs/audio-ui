/**
 * What a menu item takes to run `run` once it is chosen, with the pointer or
 * the keys, given the event that chose it: this base's menus run an item's
 * `onSelect` for both, and its `onClick` for a pointer's click alone. Spread
 * it on the item: `<DropdownMenuItem {...selectProps(rename)}>`.
 */
export function selectProps(run: (event: Event) => unknown) {
  return { onSelect: run };
}

/** What a menu item takes to close its menu once it is chosen, a checkbox's or a radio's too: `<DropdownMenuRadioItem {...closeOnChoice}>`. */
export const closeOnChoice = { closeOnSelect: true } as const;
