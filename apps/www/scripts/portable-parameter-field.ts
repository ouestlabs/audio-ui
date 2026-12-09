/**
 * How the parameter field is drawn in Vue, Svelte and custom elements, where
 * it is ui-sdk's number input inside a `data-slot="parameter-field"` of its
 * own: the input group's shape, the label and the unit muted, the value in
 * monospace figures, as the React field draws it with the input group. A key
 * of two slots styles ui-sdk's part inside the field alone, and leaves any
 * other number input of the page as it is.
 */
export const parameterFieldParts = Object.freeze({
  "parameter-field": "inline-flex w-auto min-w-0 align-middle",
  "parameter-field number-input-group":
    "cn-input-group cn-parameter-field group/input-group relative flex h-8 min-w-0 items-center rounded-lg border border-input transition-colors outline-none has-[input:disabled]:opacity-50 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-3 has-[input[aria-invalid=true]]:ring-destructive/20 dark:bg-input/30",
  "parameter-field number-input-scrub-area":
    "cn-input-group-addon flex h-auto cursor-ew-resize select-none items-center justify-center py-1.5 text-muted-foreground text-sm font-medium first:ps-2 last:pe-2 data-[orientation=vertical]:cursor-ns-resize",
  "parameter-field-label":
    "cn-input-group-text cn-parameter-field-label flex items-center",
  "parameter-field-unit":
    "cn-input-group-text cn-parameter-field-unit flex items-center",
  "parameter-field number-input-control":
    "cn-input-group-input cn-parameter-field-value h-full w-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-2 text-sm shadow-none outline-none",
});

/** The parts whose look changes with the field's `data-size`. */
export const parameterFieldSizes = Object.freeze({
  "number-input-group": Object.freeze({ sm: "cn-parameter-field-size-sm" }),
  "parameter-field-label": Object.freeze({
    sm: "cn-parameter-field-label-sm",
  }),
});
