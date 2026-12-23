import { cn } from "@/registry/lib/utils";

/**
 * How each part of the parameter field is drawn, by its `data-slot`, its name
 * and its unit by their `data-part`: shadcn's
 * input group, its addons, its control and its buttons, written out so that
 * Vue, Svelte and the custom element wear what React does with no React.
 */
export const parameterFieldParts = Object.freeze({
  "number-input":
    "group/input-group cn-input-group relative flex w-full min-w-0 items-center outline-none has-[>textarea]:h-auto cn-parameter-field",
  "input-group-addon":
    "cn-input-group-addon flex cursor-text items-center justify-center select-none",
  "input-group-addon[data-align=inline-start]":
    "cn-input-group-addon-align-inline-start order-first",
  "input-group-addon[data-align=inline-end]":
    "cn-input-group-addon-align-inline-end order-last",
  "number-input-scrub-area": "select-none",
  "number-input-scrub-area[data-orientation=horizontal]": "cursor-ew-resize",
  "number-input-scrub-area[data-orientation=vertical]": "cursor-ns-resize",
  "parameter-field-label":
    "cn-input-group-text flex items-center [&_svg]:pointer-events-none cn-parameter-field-label",
  "parameter-field-unit":
    "cn-input-group-text flex items-center [&_svg]:pointer-events-none cn-parameter-field-unit",
  "input-group-control": cn(
    "cn-input w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
    "cn-input-group-input flex-1 cn-parameter-field-value"
  ),
  // `buttonVariants({ size: "default", variant: "ghost" })`, then the input group's `icon-xs`, merged as shadcn's `InputGroupButton` merges them.
  button: cn(
    "cn-button group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    "cn-button-variant-ghost cn-button-size-default",
    "cn-input-group-button flex items-center shadow-none cn-input-group-button-size-icon-xs"
  ),
});

/** The parts whose look changes with the field's `data-size`. */
export const parameterFieldSizes = Object.freeze({
  "number-input": Object.freeze({ sm: "cn-parameter-field-size-sm" }),
  "parameter-field-label": Object.freeze({
    sm: "cn-parameter-field-label-sm",
  }),
});

/** What the field shows of its number: as many decimals as asked, or as its step has, and 1200 Hz rather than 1,200. */
export function parameterFieldFormat(
  step: number,
  precision?: number,
  format?: Intl.NumberFormatOptions
): Intl.NumberFormatOptions {
  const text = String(step);
  const point = text.indexOf(".");
  const digits = precision ?? (point < 0 ? 0 : text.length - point - 1);
  return {
    // A format given says how many digits itself, unless a precision is asked for too.
    ...(format && precision === undefined
      ? {}
      : { maximumFractionDigits: digits, minimumFractionDigits: digits }),
    useGrouping: false,
    ...format,
  };
}

/** The names of the steppers a field asks for: their own, or "Decrease" and "Increase" and its label. */
export const parameterFieldSteppers = (
  label: string,
  steppers: boolean | { decrement: string; increment: string }
) =>
  typeof steppers === "object"
    ? steppers
    : { decrement: `Decrease ${label}`, increment: `Increase ${label}` };

/** Lets a press beside the number, on the name or the unit, go to it, as shadcn's input group does; one on a stepper stays there. Returns how to stop. */
export function bindAddons(field: HTMLElement) {
  const onClick = ({ target }: MouseEvent) => {
    if (
      target instanceof Element &&
      target.closest('[data-slot="input-group-addon"]') &&
      !target.closest("button")
    ) {
      field.querySelector("input")?.focus();
    }
  };
  field.addEventListener("click", onClick);
  return () => field.removeEventListener("click", onClick);
}
