/**
 * How the setting fields are drawn in Vue, Svelte and custom elements, where
 * each is ui-sdk's slider, radio group, switch or select inside a
 * `data-slot="<name>"` of its own: the shell of the style's input, the name
 * at the start, the control at the end, as the React fields draw them. A key
 * of two slots styles ui-sdk's part inside the field alone, and leaves any
 * other slider or radio group of the page as it is. A select's menu leaves
 * the field for the page's top layer: it is found by the `data-part` the
 * field gives it.
 */
import type { CssObject } from "./portable-css.ts";

/** A field's size, on its root's `data-size`. */
const SMALL = Object.freeze({ sm: "cn-setting-field-size-sm" });

export const sliderFieldParts = Object.freeze({
  "slider-field": "block w-full min-w-0",
  "slider-field slider": "cn-setting-field cn-slider-field",
  "slider-field-label": "cn-setting-field-label",
  "slider-field slider-control": "cn-slider-field-control",
  // A custom element is inline: the track takes the box a div has.
  "slider-field slider-track": "cn-slider-field-track block",
  "slider-field slider-indicator": "cn-slider-field-indicator",
  "slider-field-origin": "cn-slider-field-origin",
  "slider-field-fill": "cn-slider-field-indicator cn-slider-field-span",
  "slider-field slider-thumb": "cn-slider-field-thumb",
  "slider-field slider-value": "cn-slider-field-value",
});

export const sliderFieldSizes = Object.freeze({ slider: SMALL });

export const choiceFieldParts = Object.freeze({
  "choice-field": "cn-setting-field",
  "choice-field-label": "cn-setting-field-label",
  "choice-field radio-group": "cn-choice-field-options",
  // A custom element is inline: an option takes the box a button has, its text centred.
  "choice-field radio":
    "cn-choice-field-option inline-flex items-center justify-center",
});

export const choiceFieldSizes = Object.freeze({ "choice-field": SMALL });

/** The switch is the style's, as shadcn's `Switch` draws it, its size on its own `data-size`. */
export const switchFieldParts = Object.freeze({
  "switch-field": "cn-setting-field cn-switch-field",
  "switch-field-label": "cn-setting-field-label",
  "switch-field switch":
    "cn-switch cn-switch-field-switch group/switch relative inline-flex items-center transition-all outline-none after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50",
  "switch-field switch-thumb":
    "cn-switch-thumb pointer-events-none block ring-0 transition-transform",
});

export const switchFieldSizes = Object.freeze({ "switch-field": SMALL });

/** The field's menu, as shadcn's `SelectContent` and `SelectItem` draw the style's. */
const MENU = "select-content[data-part=select-field]";

export const selectFieldParts = Object.freeze({
  "select-field": "block w-full min-w-0",
  "select-field select-trigger": "cn-setting-field cn-select-field",
  "select-field-label": "cn-setting-field-label",
  "select-field-value": "cn-select-field-value",
  "select-field-icon": "cn-select-field-icon",
  [MENU]:
    "cn-select-content relative max-h-(--available-height) w-(--anchor-width) origin-(--transform-origin) overflow-x-hidden overflow-y-auto",
  [`${MENU} select-group`]: "cn-select-group",
  [`${MENU} select-item`]:
    "cn-select-item relative flex w-full cursor-default items-center outline-hidden select-none data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  [`${MENU} select-item-text`]:
    "cn-select-item-text shrink-0 whitespace-nowrap",
  [`${MENU} select-item-indicator`]: "cn-select-item-indicator",
  [`${MENU} select-field-check`]: "cn-select-item-indicator-icon",
});

export const selectFieldSizes = Object.freeze({ "select-trigger": SMALL });

/** What a page without Tailwind lacks in the menu, as the field's root has it: the menu is not inside the root. */
export const selectFieldMenu: CssObject = Object.freeze({
  ":where([data-slot=select-content][data-part=select-field], [data-slot=select-content][data-part=select-field] *)":
    Object.freeze({
      border: "0 solid var(--border)",
      "box-sizing": "border-box",
      margin: "0",
    }),
  ":where([data-slot=select-content][data-part=select-field] svg)":
    Object.freeze({ display: "block" }),
});
