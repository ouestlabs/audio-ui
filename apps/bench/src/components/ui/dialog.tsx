import {
  DialogBackdrop as DialogBackdropPrimitive,
  DialogClose as DialogClosePrimitive,
  DialogContent as DialogContentPrimitive,
  DialogDescription as DialogDescriptionPrimitive,
  Dialog as DialogPrimitive,
  DialogShortcut as DialogShortcutPrimitive,
  DialogTitle as DialogTitlePrimitive,
  DialogTrigger as DialogTriggerPrimitive,
} from "@ui-sdk/react/dialog";
import { cn } from "cn";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";
import { createTriggerGuard } from "@/lib/trigger-guard";

const triggerGuard = createTriggerGuard();

const DialogTrigger = ({
  className,
  ref,
  ...props
}: ComponentProps<typeof DialogTriggerPrimitive>) => {
  const attach = triggerGuard.useTrigger(ref, props.controller !== undefined);

  return (
    <DialogTriggerPrimitive
      className={
        props.render
          ? className
          : cx(
              "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-border bg-background px-2.5 text-sm font-medium transition-[color,background-color,box-shadow] ease-out select-none motion-reduce:transition-none hover:bg-muted aria-expanded:bg-muted dark:inset-ring-input dark:bg-input/30 outline-none focus-visible:inset-ring-foreground/50 dark:focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
              className
            )
      }
      ref={attach}
      {...props}
    />
  );
};

const DialogBackdrop = ({
  className,
  ...props
}: ComponentProps<typeof DialogBackdropPrimitive>) => (
  <DialogBackdropPrimitive
    className={cx(
      "fixed inset-0 bg-black/10 transition-opacity duration-150 ease-out motion-reduce:transition-none supports-backdrop-filter:backdrop-blur-xs data-starting-style:opacity-0 data-ending-style:opacity-0",
      className
    )}
    {...props}
  />
);

const DialogContent = ({
  className,
  ...props
}: ComponentProps<typeof DialogContentPrimitive>) => (
  <DialogContentPrimitive
    className={cx(
      "fixed inset-0 m-auto grid h-fit max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] gap-4 overflow-y-auto rounded-xl p-4 sm:max-w-sm border-0 inset-ring-0 bg-popover text-sm text-popover-foreground shadow-md ring-1 ring-foreground/5 dark:ring-foreground/10 outline-none transition-[opacity,scale] duration-150 ease-out data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 motion-reduce:transition-none data-[presentation=sheet]:inset-auto data-[presentation=sheet]:inset-x-0 data-[presentation=sheet]:my-0 data-[presentation=sheet]:max-h-(--available-height) data-[presentation=sheet]:max-w-lg data-[presentation=sheet]:sm:max-w-lg data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:pb-[max(1rem,env(safe-area-inset-bottom))] data-[presentation=sheet]:data-starting-style:scale-100 data-[presentation=sheet]:data-starting-style:opacity-100 data-[presentation=sheet]:data-ending-style:scale-100 data-[presentation=sheet]:data-ending-style:opacity-100",
      className
    )}
    {...props}
  />
);

const DialogHeader = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn("flex flex-col gap-2", className)}
    data-slot="dialog-header"
    {...props}
  />
);

const DialogFooter = ({ className, ...props }: ComponentProps<"div">) => (
  <div
    className={cn(
      "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
      className
    )}
    data-slot="dialog-footer"
    {...props}
  />
);

const DialogTitle = ({
  className,
  ...props
}: ComponentProps<typeof DialogTitlePrimitive>) => (
  <DialogTitlePrimitive
    className={cx("font-heading text-base leading-none font-medium", className)}
    {...props}
  />
);

const DialogDescription = ({
  className,
  ...props
}: ComponentProps<typeof DialogDescriptionPrimitive>) => (
  <DialogDescriptionPrimitive
    className={cx("text-sm text-muted-foreground", className)}
    {...props}
  />
);

const DialogClose = ({
  className,
  ...props
}: ComponentProps<typeof DialogClosePrimitive>) => (
  <DialogClosePrimitive
    className={
      props.render
        ? className
        : cx(
            "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-border bg-background px-2.5 text-sm font-medium transition-[color,background-color,box-shadow] ease-out select-none motion-reduce:transition-none hover:bg-muted aria-expanded:bg-muted dark:inset-ring-input dark:bg-input/30 outline-none focus-visible:inset-ring-foreground/50 dark:focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
            className
          )
    }
    {...props}
  />
);

const DialogShortcut = ({
  className,
  ...props
}: ComponentProps<typeof DialogShortcutPrimitive>) => (
  <DialogShortcutPrimitive
    className={cx(
      "ms-auto ps-4 text-xs tracking-widest text-muted-foreground",
      className
    )}
    {...props}
  />
);

const Dialog = ({
  onOpenChange,
  ...props
}: ComponentProps<typeof DialogPrimitive>) => {
  const { triggers, guard } = triggerGuard.useGuard();

  return (
    <triggerGuard.Triggers value={triggers}>
      <DialogPrimitive
        onOpenChange={guard(onOpenChange)}
        presentation="auto"
        {...props}
      />
    </triggerGuard.Triggers>
  );
};

export {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogShortcut,
  DialogTitle,
  DialogTrigger,
};
