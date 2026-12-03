import {
  ToggleGroup as ToggleGroupPrimitive,
  ToggleIcon as ToggleIconPrimitive,
  Toggle as TogglePrimitive,
} from "@ui-sdk/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import { type ComponentProps, useCallback, useRef } from "react";
import { cx } from "@/lib/cx";
import { useMergedRef } from "@/lib/use-merged-ref";

const toggleVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap select-none transition-[color,background-color,border-color,box-shadow,opacity,translate,scale] ease-out outline-none motion-reduce:transition-none active:not-data-disabled:translate-y-px focus-visible:inset-ring focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-default data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    defaultVariants: {
      size: "default",
      variant: "default",
    },
    variants: {
      size: {
        default: "h-8 min-w-8 px-2.5",
        icon: "size-8",
        sm: "h-7 min-w-7 px-2 text-[0.8rem]",
      },
      variant: {
        default:
          "not-data-disabled:hover:bg-muted data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:not-data-disabled:hover:bg-primary/80 data-pressed:focus-visible:inset-ring-2 data-pressed:focus-visible:inset-ring-background",
        ghost:
          "not-data-disabled:hover:bg-muted dark:not-data-disabled:hover:bg-muted/50",
        outline:
          "border-border bg-transparent not-data-disabled:hover:bg-muted data-pressed:bg-muted",
      },
    },
  }
);

const Toggle = ({
  className,
  variant,
  size,
  ...props
}: ComponentProps<typeof TogglePrimitive> &
  VariantProps<typeof toggleVariants>) => (
  <TogglePrimitive
    className={cx(toggleVariants({ size, variant }), className)}
    data-value={props.value}
    {...props}
  />
);

// Left alone, an agent's `setValue([])` releases a disabled toggle: vercel-labs/ui#1659.
const canBePressed = (
  next: unknown[],
  toggles: HTMLElement[],
  keepsOne: boolean,
  multiple: boolean
) => {
  const pressed = toggles.filter(
    (toggle) => toggle.getAttribute("aria-pressed") === "true"
  );
  if (keepsOne && next.length === 0 && pressed.length > 0) {
    return false;
  }
  if (!multiple && next.length > 0) {
    return true;
  }
  return pressed.every(
    (toggle) =>
      !Object.hasOwn(toggle.dataset, "disabled") ||
      next.includes(toggle.dataset.value)
  );
};

const ToggleGroup = ({
  className,
  ref,
  onValueChange,
  ...props
}: ComponentProps<typeof ToggleGroupPrimitive>) => {
  const group = useRef<HTMLDivElement | null>(null);
  const keep = useCallback((node: HTMLDivElement) => {
    group.current = node;
  }, []);
  const attach = useMergedRef(ref, keep);
  const { deselectable, multiple: multipleProp } = props;
  const handleValueChange = useCallback<
    NonNullable<ComponentProps<typeof ToggleGroupPrimitive>["onValueChange"]>
  >(
    (value, details) => {
      const multiple = multipleProp === true;
      const toggles = [
        ...(group.current?.querySelectorAll<HTMLElement>("[data-value]") ?? []),
      ];
      if (
        details.source === "agent" &&
        !canBePressed(
          value,
          toggles,
          !multiple && deselectable === false,
          multiple
        )
      ) {
        details.cancel();
        return;
      }
      onValueChange?.(value, details);
    },
    [deselectable, multipleProp, onValueChange]
  );

  return (
    <ToggleGroupPrimitive
      className={cx(
        "flex w-fit items-center gap-1 data-[orientation=vertical]:flex-col",
        className
      )}
      onValueChange={handleValueChange}
      ref={attach}
      {...props}
    />
  );
};

const ToggleIcon = ({
  className,
  ...props
}: ComponentProps<typeof ToggleIconPrimitive>) => (
  <ToggleIconPrimitive
    className={cx("inline-flex rtl:data-mirror:-scale-x-100", className)}
    {...props}
  />
);

export { Toggle, ToggleGroup, ToggleIcon, toggleVariants };
