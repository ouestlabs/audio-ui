import { cn } from "@/lib/utils";

/**
 * How each part of the parameter field is drawn, by its `data-slot`, its name
 * and its unit by their `data-part`: shadcn's
 * input group, its addons, its control and its buttons, written out so that
 * Vue, Svelte and the custom element wear what React does with no React.
 */
export const parameterFieldParts = Object.freeze({
  "number-input":
    "group/input-group border-input dark:bg-input/30 has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:border-ring has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-ring/50 has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-destructive/20 has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:border-destructive dark:has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-destructive/40 has-disabled:[&:not(:has([popover]_:disabled))]:bg-input/50 dark:has-disabled:[&:not(:has([popover]_:disabled))]:bg-input/80 h-8 rounded-lg border transition-colors in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:ring-0 has-disabled:[&:not(:has([popover]_:disabled))]:opacity-50 has-[[data-slot=input-group-control]:focus-visible]:[&:not(:has([popover]_[data-slot=input-group-control]:focus-visible))]:ring-3 has-[[data-slot][aria-invalid=true]]:[&:not(:has([popover]_[data-slot][aria-invalid=true]))]:ring-3 has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>[data-align=block-end]]:[&>input]:pt-3 has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5 relative flex w-full min-w-0 items-center outline-none has-[>textarea]:h-auto w-auto min-w-0",
  "input-group-addon":
    "text-muted-foreground h-auto gap-2 py-1.5 text-sm font-medium group-data-[disabled=true]/input-group:opacity-50 [&>kbd]:rounded-[calc(var(--radius)-5px)] [&>svg:not([class*='size-'])]:size-4 flex cursor-text items-center justify-center select-none",
  "input-group-addon[data-align=inline-start]":
    "pl-2 has-[>button]:ml-[-0.3rem] has-[>kbd]:ml-[-0.15rem] order-first",
  "input-group-addon[data-align=inline-end]":
    "pr-2 has-[>button]:mr-[-0.3rem] has-[>kbd]:mr-[-0.15rem] order-last",
  "number-input-scrub-area": "select-none",
  "number-input-scrub-area[data-orientation=horizontal]": "cursor-ew-resize",
  "number-input-scrub-area[data-orientation=vertical]": "cursor-ns-resize",
  "parameter-field-label":
    "text-muted-foreground gap-2 text-sm [&_svg:not([class*='size-'])]:size-4 flex items-center [&_svg]:pointer-events-none text-muted-foreground text-xs uppercase tracking-wide",
  "parameter-field-unit":
    "text-muted-foreground gap-2 text-sm [&_svg:not([class*='size-'])]:size-4 flex items-center [&_svg]:pointer-events-none text-muted-foreground",
  "input-group-control": cn(
    "dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-3 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
    "rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent flex-1 min-w-0 text-end font-mono tabular-nums"
  ),
  // `buttonVariants({ size: "default", variant: "ghost" })`, then the input group's `icon-xs`, merged as shadcn's `InputGroupButton` merges them.
  button: cn(
    "focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-3 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&_svg:not([class*='size-'])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
    "hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
    "gap-2 text-sm flex items-center shadow-none size-6 rounded-[calc(var(--radius)-3px)] p-0 has-[>svg]:p-0"
  ),
});

/** The parts whose look changes with the field's `data-size`. */
export const parameterFieldSizes = Object.freeze({
  "number-input": Object.freeze({ sm: "h-7 text-xs [&_input]:text-xs" }),
  "parameter-field-label": Object.freeze({
    sm: "text-[0.625rem]",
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