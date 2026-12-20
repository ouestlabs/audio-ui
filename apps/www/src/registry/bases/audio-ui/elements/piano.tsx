import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import {
  pianoParts,
  pianoSizes,
} from "@/registry/bases/audio-ui/elements/piano-parts";
import { cn } from "@/registry/lib/utils";
import { Piano as PianoPrimitive } from "@/registry/primitives/piano/react";

const pianoVariants = cva(pianoParts.piano, {
  defaultVariants: { size: "default" },
  variants: { size: pianoSizes.piano },
});

interface PianoProps
  extends Omit<
      ComponentProps<typeof PianoPrimitive.Root>,
      "children" | "className"
    >,
    VariantProps<typeof pianoVariants> {
  className?: string;
}

export function Piano({ className, size, ...props }: PianoProps) {
  return (
    <PianoPrimitive.Root
      className={cn(pianoVariants({ size }), className)}
      data-size={size ?? "default"}
      data-slot="piano"
      {...props}
    >
      {({ pitches }) =>
        pitches.map((pitch) => (
          <PianoPrimitive.Key
            className={pianoParts["piano-key"]}
            key={pitch}
            pitch={pitch}
          />
        ))
      }
    </PianoPrimitive.Root>
  );
}

// Exported here too, where a project imported them before they had a file of their own.
export {
  pianoParts,
  pianoSizes,
} from "@/registry/bases/audio-ui/elements/piano-parts";
