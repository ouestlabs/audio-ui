import { CircleNotchIcon } from "@phosphor-icons/react";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import { cn } from "cn";
import type { ComponentProps } from "react";

const buttonVariants = cva(
  "focus-visible:inset-ring-foreground/50 focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:inset-ring-destructive dark:aria-invalid:inset-ring-destructive/50 rounded-lg border border-transparent inset-ring inset-ring-transparent bg-clip-padding text-sm font-medium focus-visible:ring-3 aria-invalid:ring-3 active:not-aria-[haspopup]:not-data-disabled:translate-y-px [&_svg:not([class*='size-'])]:size-4 group/button inline-flex data-pending:cursor-progress data-pending:**:data-[icon=inline-start]:hidden shrink-0 items-center justify-center whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity,translate,scale] outline-none select-none disabled:pointer-events-none disabled:opacity-50 data-disabled:opacity-50 data-disabled:not-data-pending:cursor-default [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-lg": "size-9",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
      },
      variant: {
        default:
          "bg-primary text-primary-foreground not-data-disabled:hover:bg-primary/80 focus-visible:inset-ring-2 focus-visible:inset-ring-background",
        destructive:
          "bg-destructive/10 not-data-disabled:hover:bg-destructive/20 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:inset-ring-destructive/40 dark:not-data-disabled:hover:bg-destructive/30",
        ghost:
          "not-data-disabled:hover:bg-muted not-data-disabled:hover:text-foreground dark:not-data-disabled:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground",
        link: "text-primary underline-offset-4 not-data-disabled:hover:underline",
        outline:
          "bg-background shadow-xs dark:shadow-none not-data-disabled:hover:bg-muted not-data-disabled:hover:text-foreground dark:bg-input/30 dark:inset-ring-input dark:focus-visible:inset-ring-foreground/50 dark:not-data-disabled:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground inset-ring-border",
        secondary:
          "bg-secondary text-secondary-foreground not-data-disabled:hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        toolbar:
          "not-data-disabled:hover:bg-muted not-data-disabled:hover:text-foreground dark:not-data-disabled:hover:bg-muted/50",
      },
    },
  }
);

const Button = ({
  className,
  variant = "default",
  size = "default",
  children,
  ...props
}: ComponentProps<typeof ButtonPrimitive> &
  VariantProps<typeof buttonVariants>) => (
  <ButtonPrimitive
    className={cn(buttonVariants({ className, size, variant }))}
    {...props}
  >
    {(state) => (
      <>
        <CircleNotchIcon
          aria-hidden="true"
          className="hidden animate-spin group-has-data-[icon=inline-start]/button:group-data-pending/button:block motion-reduce:animate-pulse"
        />
        {typeof children === "function" ? children(state) : (children ?? null)}
      </>
    )}
  </ButtonPrimitive>
);

export { Button, buttonVariants };
