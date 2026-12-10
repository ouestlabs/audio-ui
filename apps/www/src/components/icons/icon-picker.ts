import {
  type ChangeDetails,
  createChange,
  createRovingFocus,
  definePrimitive,
  selects,
  spatialMove,
} from "@ui-sdk/core";

type IconPickerReason = "item-press" | "list-navigation";

export interface IconPickerOptions {
  defaultValue?: string | null;
  /** A press on an icon, a click, Enter or Space, even on the one already picked. */
  onAction?: (value: string, details: { event?: Event }) => void;
  onValueChange?: (
    value: string,
    details: ChangeDetails<IconPickerReason>
  ) => void;
  value?: string | null;
}

interface IconPickerState {
  focused: string | null;
  value: string | null;
}

/**
 * Icons to pick one from, by group: a listbox whose options flow into rows.
 * An arrow goes to the nearest icon on screen that way, and the selection
 * follows focus, as in a radio group. A press is an action apart from the selection.
 */
export const iconPicker = definePrimitive({
  name: "icon-picker",
  options: {
    defaultValue: "string",
    onAction: "callback",
    onValueChange: "callback",
    value: "string",
  },
  controlled: ["value"],
  state: (options: IconPickerOptions): IconPickerState => ({
    focused: null,
    value: options.value ?? options.defaultValue ?? null,
  }),
  sync: (options) =>
    options.value === undefined ? {} : { value: options.value },
  api: (context) => {
    const change = createChange(context);
    const nearest = spatialMove();
    const roving = createRovingFocus<IconPickerState, { value: string }>(
      context,
      {
        claims: (state, item) =>
          state.value === null || item.key === state.value,
        key: "focused",
        // At an edge an arrow stays on its icon rather than scroll the page.
        move: (event, group) =>
          nearest(event, group) ??
          (event.key.startsWith("Arrow") && !event.ctrlKey && !event.metaKey
            ? group.from.key
            : undefined),
        preferred: (item) => item.key === context.store.get().value,
        remember: false,
        slot: "item",
      }
    );
    const choose = (value: string, event?: Event) => {
      change("value", value, { event, reason: "item-press" });
      context.options().onAction?.(value, { event });
    };
    return {
      choose,
      keydown(event: KeyboardEvent, el: HTMLElement, key: string) {
        // An option is a div: Enter and Space press it, as a click does.
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          choose(key, event);
          return;
        }
        const moved = roving.keydown(event, el);
        if (moved && moved.key !== moved.from) {
          change("value", moved.key, { event, reason: "list-navigation" });
        }
      },
      roving,
    };
  },
  slots: (slot) => ({
    root: slot({
      keys: { none: "Each option handles the keys that leave it." },
      role: "listbox",
    }),
    group: slot<{ value: string }>({
      attrs: (_state, { id, key }) => ({ "aria-labelledby": `${id}-${key}` }),
      props: { value: "string" },
      role: "group",
    }),
    label: slot<{ value: string }>({
      attrs: (_state, { id, key }) => ({ id: `${id}-${key}` }),
      props: { value: "string" },
    }),
    item: slot<{ value: string }>({
      attrs: (state, part) => ({
        "aria-selected": String(state.value === part.key),
        tabindex: part.api.roving.tabIndex(state, part),
      }),
      bind: (el, part) => part.api.roving.bind(el, part),
      focus: "roving",
      keys: [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Home",
        "End",
        "Enter",
        " ",
      ],
      on: {
        keydown: (event, { el, api, key }) => {
          if (el) {
            api.keydown(event, el, key);
          }
        },
      },
      press: ({ api, key }, event) => api.choose(key, event),
      props: { value: "string" },
      role: "option",
      selects: selects({
        focused: ({ key }) => [key, null],
        value: ({ key }) => [key, null],
      }),
    }),
  }),
  agent: { actions: ["choose"] },
});
