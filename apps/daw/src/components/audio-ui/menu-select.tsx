export function selectProps(run: (event: Event) => unknown) {
  return { onSelect: run };
}

/** What a menu item takes to close its menu once it is chosen, a checkbox's or a radio's too: `<DropdownMenuRadioItem {...closeOnChoice}>`. */
export const closeOnChoice = { closeOnSelect: true } as const;