import { createParts } from "@ui-sdk/react/primitive";
import type { ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { pad } from "../core";

/** Which element each part is. */
const parts = createParts(pad, { item: "button", root: "div" });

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

type PadProps = Omit<
  ComponentProps<typeof parts.Root>,
  "className" | "style"
> & {
  className?: string;
  style?: CSSProperties;
};

/**
 * A grid of pads to strike, `columns` to a row. Each pad sounds while held,
 * by pointer or with Enter or Space, and flashes as hard as it was struck. The
 * arrow keys move between pads.
 */
function Pad({ className, columns = 4, style, ...props }: PadProps) {
  return (
    <parts.Root
      className={cn(padParts.pad, className)}
      columns={columns}
      data-slot="pad"
      style={{ "--pad-columns": columns, ...style } as CSSProperties}
      {...props}
    />
  );
}

type PadItemProps = Omit<ComponentProps<typeof parts.Item>, "className"> & {
  className?: string;
};

/** One pad: give it a `value`, and a label as its content or `aria-label`. */
function PadItem({ className, ...props }: PadItemProps) {
  return (
    <parts.Item
      className={cn(padParts["pad-item"], className)}
      data-slot="pad-item"
      {...props}
    />
  );
}

export { Pad, PadItem };
