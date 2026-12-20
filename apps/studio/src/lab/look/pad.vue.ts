import { createParts } from "@ui-sdk/vue/primitive";
import { defineComponent, h } from "vue";
import { pad } from "@/components/audio-ui/pad/core";
import { cn } from "@/lib/utils";

/*
 * What the pads wear in Vue: the same classes as `react` and `web` give its
 * parts. The page edits them here, in its own file.
 */
/**
 * How each part of the pads is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the props: the React pads apply these classes,
 * and `registry:build` writes them as plain CSS on the parts for every other
 * framework. The root reads its columns from `--pad-columns`.
 */
export const padParts = Object.freeze({
  pad: "grid w-full select-none grid-cols-[repeat(var(--pad-columns),minmax(0,1fr))] gap-2 data-disabled:opacity-50",
  "pad-item":
    "rounded-[min(var(--radius-md),10px)] border bg-muted/60 text-muted-foreground outline-none transition-[background-color,border-color,color,transform] duration-100 ease-out hover:not-data-active:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-selected:scale-[0.97] data-selected:border-primary data-selected:bg-[color-mix(in_oklab,var(--primary)_calc(55%_+_var(--pad-velocity,1)*45%),var(--muted))] data-selected:text-primary-foreground data-selected:duration-0 motion-reduce:transition-none motion-reduce:data-selected:scale-100 focus-visible:border-ring flex aspect-square min-w-0 cursor-pointer items-end justify-start p-2 text-left font-medium text-xs data-disabled:pointer-events-none",
});

/** Which element each part is. */
const parts = createParts(pad, { item: "button", root: "div" });

/** A grid of pads to strike, `columns` to a row. */
export const Pad = defineComponent(
  (props: { columns?: number }, { attrs, slots }) =>
    () => {
      const columns = props.columns ?? 4;
      const { class: extra, style, ...rest } = attrs;
      return h(
        parts.Root,
        {
          ...rest,
          class: cn(padParts.pad, extra as string),
          columns,
          "data-slot": "pad",
          style: {
            "--pad-columns": columns,
            ...(typeof style === "object" ? style : undefined),
          },
        },
        slots
      );
    },
  { inheritAttrs: false, name: "Pad", props: ["columns"] }
);

/** One pad: give it a `value`, and a label as its content or `aria-label`. */
export const PadItem = defineComponent(
  (props: { value: string }, { attrs, slots }) =>
    () => {
      const { class: extra, ...rest } = attrs;
      return h(
        parts.Item,
        {
          ...rest,
          class: cn(padParts["pad-item"], extra as string),
          "data-slot": "pad-item",
          value: props.value,
        },
        slots
      );
    },
  { inheritAttrs: false, name: "PadItem", props: ["value"] }
);
