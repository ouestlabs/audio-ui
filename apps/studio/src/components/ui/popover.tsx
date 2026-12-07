import {
  PopoverArrow as PopoverArrowPrimitive,
  PopoverClose as PopoverClosePrimitive,
  PopoverContent as PopoverContentPrimitive,
  PopoverDescription as PopoverDescriptionPrimitive,
  Popover as PopoverPrimitive,
  PopoverShortcut as PopoverShortcutPrimitive,
  PopoverTitle as PopoverTitlePrimitive,
  PopoverTrigger as PopoverTriggerPrimitive,
} from "@ui-sdk/react/popover";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";
import { createTriggerGuard } from "@/lib/trigger-guard";

const triggerGuard = createTriggerGuard();

const PopoverTrigger = ({
  className,
  ref,
  ...props
}: ComponentProps<typeof PopoverTriggerPrimitive>) => {
  const attach = triggerGuard.useTrigger(ref, props.controller !== undefined);

  return (
    <PopoverTriggerPrimitive
      className={
        props.render
          ? className
          : cx(
              "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-border bg-background px-2.5 text-sm font-medium transition-[color,background-color,box-shadow] ease-out select-none motion-reduce:transition-none not-data-disabled:hover:bg-muted aria-expanded:bg-muted dark:inset-ring-input dark:bg-input/30 outline-none focus-visible:inset-ring-foreground/50 dark:focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-default data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
              className
            )
      }
      ref={attach}
      {...props}
    />
  );
};

const PopoverContent = ({
  className,
  ...props
}: ComponentProps<typeof PopoverContentPrimitive>) => (
  <PopoverContentPrimitive
    className={cx(
      "origin-(--transform-origin) rounded-lg border-0 inset-ring-0 bg-popover text-sm text-popover-foreground shadow-md ring-1 ring-foreground/5 dark:ring-foreground/10 outline-none flex w-72 max-w-(--available-width) max-h-(--available-height) flex-col gap-2.5 overflow-y-auto overscroll-contain p-2.5 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-[presentation=sheet]:mx-auto data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-lg data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:p-4 data-[presentation=sheet]:pb-[max(1rem,env(safe-area-inset-bottom))] data-[presentation=sheet]:data-starting-style:scale-100 data-[presentation=sheet]:data-starting-style:opacity-100 data-[presentation=sheet]:data-ending-style:scale-100 data-[presentation=sheet]:data-ending-style:opacity-100",
      className
    )}
    {...props}
  />
);

const PopoverArrow = ({
  className,
  ...props
}: ComponentProps<typeof PopoverArrowPrimitive>) => (
  <PopoverArrowPrimitive
    className={cx("size-2 rotate-45 bg-popover", className)}
    {...props}
  />
);

const PopoverTitle = ({
  className,
  ...props
}: ComponentProps<typeof PopoverTitlePrimitive>) => (
  <PopoverTitlePrimitive
    className={cx("font-heading text-sm font-medium", className)}
    {...props}
  />
);

const PopoverDescription = ({
  className,
  ...props
}: ComponentProps<typeof PopoverDescriptionPrimitive>) => (
  <PopoverDescriptionPrimitive
    className={cx("text-sm text-muted-foreground", className)}
    {...props}
  />
);

const PopoverClose = ({
  className,
  ...props
}: ComponentProps<typeof PopoverClosePrimitive>) => (
  <PopoverClosePrimitive
    className={
      props.render
        ? className
        : cx(
            "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-border bg-background px-2.5 text-sm font-medium transition-[color,background-color,box-shadow] ease-out select-none motion-reduce:transition-none not-data-disabled:hover:bg-muted aria-expanded:bg-muted dark:inset-ring-input dark:bg-input/30 outline-none focus-visible:inset-ring-foreground/50 dark:focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-default data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            className
          )
    }
    {...props}
  />
);

const PopoverShortcut = ({
  className,
  ...props
}: ComponentProps<typeof PopoverShortcutPrimitive>) => (
  <PopoverShortcutPrimitive
    className={cx(
      "ms-auto ps-4 text-xs tracking-widest text-muted-foreground",
      className
    )}
    {...props}
  />
);

const Popover = ({
  onOpenChange,
  ...props
}: ComponentProps<typeof PopoverPrimitive>) => {
  const { triggers, guard } = triggerGuard.useGuard();

  return (
    <triggerGuard.Triggers value={triggers}>
      <PopoverPrimitive
        onOpenChange={guard(onOpenChange)}
        presentation="auto"
        {...props}
      />
    </triggerGuard.Triggers>
  );
};

export {
  Popover,
  PopoverArrow,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverShortcut,
  PopoverTitle,
  PopoverTrigger,
};
