import {
  CommandEmpty as CommandEmptyPrimitive,
  CommandGroupLabel as CommandGroupLabelPrimitive,
  CommandGroup as CommandGroupPrimitive,
  CommandInput as CommandInputPrimitive,
  CommandItemIcon as CommandItemIconPrimitive,
  CommandItem as CommandItemPrimitive,
  CommandItems as CommandItemsPrimitive,
  CommandItemText as CommandItemTextPrimitive,
  CommandList as CommandListPrimitive,
  CommandPage as CommandPagePrimitive,
  Command as CommandPrimitive,
  CommandSeparator as CommandSeparatorPrimitive,
  CommandShortcut as CommandShortcutPrimitive,
  CommandStatus as CommandStatusPrimitive,
} from "@ui-sdk/react/command";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const Command = ({
  className,
  ...props
}: ComponentProps<typeof CommandPrimitive>) => (
  <CommandPrimitive
    className={cx(
      "flex w-full flex-col overflow-hidden rounded-xl p-1 border-0 inset-ring-0 bg-popover text-sm text-popover-foreground shadow-md ring-1 ring-foreground/5 dark:ring-foreground/10 outline-none",
      className
    )}
    {...props}
  />
);

const CommandInput = ({
  className,
  ...props
}: ComponentProps<typeof CommandInputPrimitive>) => (
  <CommandInputPrimitive
    className={cx(
      "h-8 w-full min-w-0 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-2.5 py-1 text-base transition-colors placeholder:text-foreground/60 md:text-sm outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-invalid:inset-ring-destructive data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50",
      className
    )}
    {...props}
  />
);

const CommandItem = ({
  className,
  ...props
}: ComponentProps<typeof CommandItemPrimitive>) => (
  <CommandItemPrimitive
    className={cx(
      "relative flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 py-1.5",
      className
    )}
    {...props}
  />
);

const CommandItemIcon = ({
  className,
  ...props
}: ComponentProps<typeof CommandItemIconPrimitive>) => (
  <CommandItemIconPrimitive
    className={cx("text-muted-foreground", className)}
    {...props}
  />
);

const CommandItemText = ({
  className,
  ...props
}: ComponentProps<typeof CommandItemTextPrimitive>) => (
  <CommandItemTextPrimitive className={cx("truncate", className)} {...props} />
);

const CommandShortcut = ({
  className,
  ...props
}: ComponentProps<typeof CommandShortcutPrimitive>) => (
  <CommandShortcutPrimitive
    className={cx(
      "ms-auto ps-4 text-xs tracking-widest text-muted-foreground",
      className
    )}
    {...props}
  />
);

const CommandGroup = ({
  className,
  ...props
}: ComponentProps<typeof CommandGroupPrimitive>) => (
  <CommandGroupPrimitive className={cx("", className)} {...props} />
);

const CommandGroupLabel = ({
  className,
  ...props
}: ComponentProps<typeof CommandGroupLabelPrimitive>) => (
  <CommandGroupLabelPrimitive
    className={cx(
      "px-1.5 py-1 text-xs font-medium text-muted-foreground",
      className
    )}
    {...props}
  />
);

const CommandSeparator = ({
  className,
  ...props
}: ComponentProps<typeof CommandSeparatorPrimitive>) => (
  <CommandSeparatorPrimitive
    className={cx("-mx-1 my-1 h-px bg-border", className)}
    {...props}
  />
);

const CommandEmpty = ({
  className,
  ...props
}: ComponentProps<typeof CommandEmptyPrimitive>) => (
  <CommandEmptyPrimitive
    className={cx(
      "py-6 text-center text-sm text-muted-foreground empty:hidden",
      className
    )}
    {...props}
  />
);

const CommandStatus = ({
  className,
  ...props
}: ComponentProps<typeof CommandStatusPrimitive>) => (
  <CommandStatusPrimitive
    className={cx(
      "px-1.5 py-1 text-xs font-medium text-muted-foreground empty:hidden",
      className
    )}
    {...props}
  />
);

const CommandItems = (props: ComponentProps<typeof CommandItemsPrimitive>) => (
  <CommandItemsPrimitive {...props} />
);

const CommandPage = (props: ComponentProps<typeof CommandPagePrimitive>) => (
  <CommandPagePrimitive {...props} />
);

const CommandList = ({
  className,
  ...props
}: ComponentProps<typeof CommandListPrimitive>) => (
  <CommandListPrimitive
    className={cx("max-h-72 overflow-y-auto pt-1", className)}
    {...props}
  />
);

export {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandItems,
  CommandItemText,
  CommandList,
  CommandPage,
  CommandSeparator,
  CommandShortcut,
  CommandStatus,
};
