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

/** A hint's tip, as shadcn's `TooltipContent` draws the style's: it leaves the field for the page's top layer, found by its `data-part`. */
const TIP = "tooltip-content[data-part=setting-field-hint]";

/** What every field draws beside its name: its glyph, then its hint's info button, and the tip it opens. */
const NAME = {
  "setting-field-icon": "cn-setting-field-icon",
  "tooltip-trigger[data-part=setting-field-hint]": "cn-setting-field-hint",
  "setting-field-hint-icon": "block size-3.5",
  [TIP]:
    "cn-tooltip-content w-fit max-w-xs origin-(--transform-origin) bg-foreground text-background",
  [`${TIP} tooltip-arrow`]:
    "cn-tooltip-arrow bg-foreground fill-foreground data-[side=bottom]:top-1 data-[side=left]:top-1/2! data-[side=left]:-right-1 data-[side=left]:-translate-y-1/2 data-[side=right]:top-1/2! data-[side=right]:-left-1 data-[side=right]:-translate-y-1/2 data-[side=top]:-bottom-2.5",
};

/** What a page without Tailwind lacks in a hint's tip, as the field's root has it: the tip is not inside the root. */
export const hintTip: CssObject = Object.freeze({
  ":where([data-slot=tooltip-content][data-part=setting-field-hint], [data-slot=tooltip-content][data-part=setting-field-hint] *)":
    Object.freeze({
      border: "0 solid var(--border)",
      "box-sizing": "border-box",
      margin: "0",
    }),
});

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
  "slider-field-input": "cn-slider-field-value cn-slider-field-input",
  ...NAME,
});

export const sliderFieldSizes = Object.freeze({ slider: SMALL });

export const choiceFieldParts = Object.freeze({
  "choice-field": "cn-setting-field",
  "choice-field-label": "cn-setting-field-label",
  "choice-field radio-group": "cn-choice-field-options",
  // A custom element is inline: an option takes the box a button has, its text centred.
  "choice-field radio":
    "cn-choice-field-option inline-flex items-center justify-center",
  ...NAME,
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
  ...NAME,
});

export const switchFieldSizes = Object.freeze({ "switch-field": SMALL });

/** The field's menu, as shadcn's `SelectContent` and `SelectItem` draw the style's. */
const MENU = "select-content[data-part=select-field]";

export const selectFieldParts = Object.freeze({
  "select-field": "cn-setting-field cn-select-field",
  "select-field-label": "cn-setting-field-label",
  "select-field select-trigger": "cn-select-field-trigger",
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
  ...NAME,
});

export const selectFieldSizes = Object.freeze({ "select-field": SMALL });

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

export const rangeFieldParts = Object.freeze({
  "range-field": "block w-full min-w-0",
  "range-field slider": "cn-setting-field cn-slider-field cn-range-field",
  "range-field-label": "cn-setting-field-label",
  "range-field slider-control": "cn-slider-field-control",
  // A custom element is inline: the track takes the box a div has.
  "range-field slider-track": "cn-slider-field-track block",
  "range-field slider-indicator": "cn-slider-field-indicator",
  "range-field slider-thumb": "cn-slider-field-thumb cn-range-field-thumb",
  "range-field slider-value": "cn-slider-field-value",
  ...NAME,
});

export const rangeFieldSizes = Object.freeze({ slider: SMALL });

/** ui-sdk's field is the shell: its label reaches over the field, the text in front of it. */
export const textFieldParts = Object.freeze({
  "text-field": "block w-full min-w-0",
  "text-field field": "cn-setting-field cn-text-field",
  "text-field field-label": "cn-setting-field-label cn-text-field-label",
  "text-field input": "cn-text-field-input",
  "text-field textarea": "cn-text-field-input",
  ...NAME,
});

export const textFieldSizes = Object.freeze({ field: SMALL });

/** The picker, as shadcn's `PopoverContent` draws the style's: it leaves the field for the page's top layer, found by its `data-part`. */
const PICKER = "popover-content[data-part=color-field]";

export const colorFieldParts = Object.freeze({
  "color-field": "block w-full min-w-0",
  "color-field field": "cn-setting-field cn-color-field",
  "color-field field-label": "cn-setting-field-label",
  "color-field color-picker": "cn-color-field-value",
  "color-field color-picker-input": "cn-color-field-input",
  "color-field popover-trigger": "cn-color-field-trigger",
  "color-field color-picker-swatch": "cn-color-field-swatch block",
  [PICKER]:
    "cn-popover-content origin-(--transform-origin) outline-hidden cn-color-field-picker",
  [`${PICKER} color-picker-area`]: "cn-color-field-area block",
  [`${PICKER} color-picker-area-thumb`]: "cn-color-field-marker block",
  [`${PICKER} color-field-row`]: "cn-setting-field cn-color-field-row",
  // The Format row is a choice field, drawn by its own sheet: its name lines up with the channels'.
  [`${PICKER} choice-field`]: "cn-color-field-row",
  [`${PICKER} color-field-row-label`]: "cn-setting-field-label",
  [`${PICKER} color-picker-slider`]: "cn-color-field-track block",
  [`${PICKER} color-picker-slider[data-channel=hue]`]: "cn-color-field-hue",
  [`${PICKER} color-picker-slider[data-channel=alpha]`]: "cn-color-field-alpha",
  [`${PICKER} color-picker-slider-thumb`]: "cn-color-field-thumb block",
  [`${PICKER} color-picker-slider-thumb color-picker-swatch`]:
    "cn-color-field-thumb-color",
  [`${PICKER} color-picker-swatches`]: "cn-color-field-swatches",
  [`${PICKER} color-picker-swatch-item`]: "cn-color-field-swatch-item block",
  ...NAME,
});

export const colorFieldSizes = Object.freeze({ field: SMALL });

/** What a page without Tailwind lacks in the picker, as the field's root has it: the picker is not inside the root. */
export const colorFieldPicker: CssObject = Object.freeze({
  ":where([data-slot=popover-content][data-part=color-field], [data-slot=popover-content][data-part=color-field] *)":
    Object.freeze({
      border: "0 solid var(--border)",
      "box-sizing": "border-box",
      margin: "0",
    }),
});

/** A row of buttons is a group of the field; alone, the button is the field. */
const WHOLE = "button[data-part=action-field-whole]";

export const actionFieldParts = Object.freeze({
  // Alone, the button's hint sits at its end.
  "action-field": "block w-full min-w-0 cn-action-field-hinted",
  "action-field-row": "cn-setting-field cn-action-field",
  "action-field-label": "cn-setting-field-label",
  "action-field-actions": "cn-action-field-actions",
  // A button's text centred, whatever box the page gives a button.
  "action-field-actions button":
    "cn-action-field-action inline-flex items-center justify-center",
  [WHOLE]: "cn-setting-field cn-action-field cn-action-field-whole",
  ...NAME,
});

export const actionFieldSizes = Object.freeze({
  "action-field-row": SMALL,
  [WHOLE]: SMALL,
});

export const vectorFieldParts = Object.freeze({
  "vector-field": "cn-setting-field cn-vector-field",
  "vector-field-label": "cn-setting-field-label",
  "vector-field-axes": "cn-vector-field-axes",
  "vector-field toggle": "cn-vector-field-link",
  "vector-field-link-icon": "block size-3.5",
  "vector-field number-input": "cn-vector-field-axis",
  "vector-field-letter": "cn-vector-field-letter",
  "vector-field number-input-control": "cn-vector-field-input",
  ...NAME,
});

export const vectorFieldSizes = Object.freeze({ "vector-field": SMALL });

/** The XY pad's parts, as the field draws them: its root the field's shell, its control the pad. */
export const xyFieldParts = Object.freeze({
  "xy-field": "block w-full min-w-0",
  "xy-field xypad": "cn-setting-field cn-xy-field",
  "xy-field-header": "cn-xy-field-header",
  "xy-field-label": "cn-setting-field-label",
  "xy-field xypad-value": "cn-xy-field-value",
  "xy-field xypad-control": "cn-xy-field-pad",
  "xy-field-line": "cn-xy-field-line",
  "xy-field xypad-thumb": "cn-xy-field-thumb",
  ...NAME,
});

export const xyFieldSizes = Object.freeze({ xypad: SMALL });

/** The knob's parts, as the field draws them: a dial that goes round, its needle and the angle typed in place. */
export const angleFieldParts = Object.freeze({
  "angle-field": "block w-full min-w-0",
  "angle-field knob": "cn-setting-field cn-angle-field",
  "angle-field-label": "cn-setting-field-label",
  "angle-field-control": "cn-angle-field-control",
  // A custom element is inline: the dial takes the box a div has.
  "angle-field knob-control": "cn-angle-field-dial block",
  "angle-field knob-indicator": "cn-angle-field-arc block",
  "angle-field knob-thumb": "cn-angle-field-needle block",
  "angle-field knob-value": "cn-angle-field-value",
  ...NAME,
});

export const angleFieldSizes = Object.freeze({ knob: SMALL });

/** The plot's parts, as the field draws them: a filled trace and its line, behind the name and the value. */
export const monitorFieldParts = Object.freeze({
  "monitor-field": "cn-setting-field cn-monitor-field",
  "monitor-field-label": "cn-setting-field-label",
  "monitor-field plot": "cn-monitor-field-plot",
  "monitor-field plot-trace": "cn-monitor-field-line",
  "monitor-field plot-trace[data-fill]": "cn-monitor-field-area",
  "monitor-field-value": "cn-monitor-field-value",
  ...NAME,
});

export const monitorFieldSizes = Object.freeze({ "monitor-field": SMALL });

/** The panel's parts: its fields in a column, a folder's name over its fields, a rule between them. Each field is drawn by its own sheet. */
export const settingsPanelParts = Object.freeze({
  "settings-panel": "cn-settings-panel",
  "settings-panel separator":
    "block h-px w-full shrink-0 bg-border cn-settings-panel-separator",
  "settings-panel collapsible": "cn-settings-panel-folder",
  "settings-panel collapsible-trigger": "cn-settings-panel-folder-trigger",
  "settings-panel-folder-label": "cn-settings-panel-folder-label",
  "settings-panel-folder-caret": "cn-settings-panel-folder-caret block",
  "settings-panel collapsible-panel": "cn-settings-panel-folder-content",
  "settings-panel-folder-fields": "cn-settings-panel-folder-fields",
  "setting-field-icon": "cn-setting-field-icon",
});
