import type { ComponentProps, CSSProperties } from "react";
import { padParts } from "@/registry/bases/audio-ui/elements/pad-parts";
import { cn } from "@/registry/lib/utils";
import { Pad as PadPrimitive } from "@/registry/primitives/pad/react";

type PadProps = Omit<
  ComponentProps<typeof PadPrimitive.Root>,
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
    <PadPrimitive.Root
      className={cn(padParts.pad, className)}
      columns={columns}
      data-slot="pad"
      style={{ "--pad-columns": columns, ...style } as CSSProperties}
      {...props}
    />
  );
}

type PadItemProps = Omit<
  ComponentProps<typeof PadPrimitive.Item>,
  "className"
> & {
  className?: string;
};

/** One pad: give it a `value`, and a label as its content or `aria-label`. */
function PadItem({ className, ...props }: PadItemProps) {
  return (
    <PadPrimitive.Item
      className={cn(padParts["pad-item"], className)}
      data-slot="pad-item"
      {...props}
    />
  );
}

// Exported here too, where a project imported them before they had a file of their own.
export { padParts } from "@/registry/bases/audio-ui/elements/pad-parts";
export { Pad, PadItem };
