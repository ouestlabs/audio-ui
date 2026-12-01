import "@ui-sdk/web/number-input";

/** How the parts of the number input are drawn: what the custom element of a page wears, as the React parts do. */
export const numberInputParts = Object.freeze({
  root: "flex w-full flex-col gap-2",
  control:
    "h-full w-full min-w-0 flex-1 border-0 inset-ring-0 bg-transparent px-1 text-center text-base tabular-nums outline-none placeholder:text-foreground/60 md:text-sm",
  group:
    "flex h-8 w-full items-center gap-0.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-0.5 transition-colors has-[input:focus-visible]:inset-ring-foreground/50 has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50 has-[input[aria-invalid=true]]:inset-ring-destructive has-[input:disabled]:opacity-50",
  scrubArea: "cursor-ew-resize text-sm font-medium select-none",
});
