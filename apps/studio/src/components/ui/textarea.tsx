import { Textarea as TextareaPrimitive } from "@ui-sdk/react/textarea";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const textareaVariants = cva(
  "w-full min-w-0 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-2.5 text-base transition-colors placeholder:text-foreground/60 md:text-sm outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-invalid:inset-ring-destructive data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50",
  {
    defaultVariants: { variant: "default" },
    variants: {
      variant: {
        default: "field-sizing-content h-auto max-h-48 min-h-16 py-2",
        overlay:
          "field-sizing-fixed h-full resize-none overflow-hidden rounded-none border-0 inset-ring-0 text-transparent caret-foreground selection:bg-primary/15 selection:text-transparent focus-visible:ring-1 focus-visible:ring-inset md:text-xs bg-transparent",
      },
    },
  }
);

const Textarea = ({
  className,
  variant,
  ...props
}: ComponentProps<typeof TextareaPrimitive> &
  VariantProps<typeof textareaVariants>) => (
  <TextareaPrimitive
    autoResize={variant !== "overlay"}
    className={cx(textareaVariants({ variant }), className)}
    {...props}
  />
);

export { Textarea, textareaVariants };
