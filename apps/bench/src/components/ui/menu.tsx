import { CaretRightIcon, CheckIcon } from "@phosphor-icons/react";
import {
  MenuCheckboxItem as MenuCheckboxItemPrimitive,
  MenuContent as MenuContentPrimitive,
  MenuContextTrigger as MenuContextTriggerPrimitive,
  MenuGroupLabel as MenuGroupLabelPrimitive,
  MenuGroup as MenuGroupPrimitive,
  MenuItemIcon as MenuItemIconPrimitive,
  MenuItemIndicator as MenuItemIndicatorPrimitive,
  MenuItem as MenuItemPrimitive,
  MenuItems as MenuItemsPrimitive,
  Menu as MenuPrimitive,
  MenuRadioGroup as MenuRadioGroupPrimitive,
  MenuRadioItem as MenuRadioItemPrimitive,
  MenuSeparator as MenuSeparatorPrimitive,
  MenuShortcut as MenuShortcutPrimitive,
  MenuSubContent as MenuSubContentPrimitive,
  MenuSub as MenuSubPrimitive,
  MenuSubTrigger as MenuSubTriggerPrimitive,
  MenuTrigger as MenuTriggerPrimitive,
} from "@ui-sdk/react/menu";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";
import { createTriggerGuard } from "@/lib/trigger-guard";

const triggerGuard = createTriggerGuard();
const subGuard = createTriggerGuard();

const MenuTrigger = ({
  className,
  ref,
  ...props
}: ComponentProps<typeof MenuTriggerPrimitive>) => {
  const attach = triggerGuard.useTrigger(ref, props.controller !== undefined);

  return (
    <MenuTriggerPrimitive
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

const MenuContextTrigger = ({
  className,
  ref,
  ...props
}: ComponentProps<typeof MenuContextTriggerPrimitive>) => {
  const attach = triggerGuard.useTrigger(ref, props.controller !== undefined);

  return (
    <MenuContextTriggerPrimitive
      className={cx(
        "flex min-h-32 items-center justify-center rounded-lg border border-dashed text-sm select-none outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
        className
      )}
      ref={attach}
      {...props}
    />
  );
};

const MenuSubContent = ({
  className,
  ...props
}: ComponentProps<typeof MenuSubContentPrimitive>) => (
  <MenuSubContentPrimitive
    className={cx(
      "origin-(--transform-origin) dark isolate rounded-lg border-0 inset-ring-0 bg-popover/70 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none backdrop-blur-2xl backdrop-saturate-150 max-h-(--available-height) min-w-32 overflow-y-auto overscroll-contain scrollbar-none p-1 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-[presentation=sheet]:mx-auto data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-lg data-[presentation=sheet]:bg-popover data-[presentation=sheet]:p-2 data-[presentation=sheet]:pb-[max(0.5rem,env(safe-area-inset-bottom))] data-[presentation=sheet]:data-starting-style:scale-100 data-[presentation=sheet]:data-starting-style:opacity-100 data-[presentation=sheet]:data-ending-style:scale-100 data-[presentation=sheet]:data-ending-style:opacity-100 data-[presentation=sheet]:ring-0 data-[presentation=sheet]:shadow-none",
      className
    )}
    {...props}
  />
);

const MenuItem = ({
  className,
  ...props
}: ComponentProps<typeof MenuItemPrimitive>) => (
  <MenuItemPrimitive
    className={cx(
      "relative flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm in-data-[presentation=sheet]:min-h-11 in-data-[presentation=sheet]:px-3 outline-none select-none data-highlighted:bg-foreground/10 data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-destructive:text-red-200 data-destructive:data-highlighted:bg-destructive/25 data-destructive:data-highlighted:text-red-100 data-pending:cursor-progress data-pending:opacity-60",
      className
    )}
    {...props}
  />
);

const MenuCheckboxItem = ({
  className,
  ...props
}: ComponentProps<typeof MenuCheckboxItemPrimitive>) => (
  <MenuCheckboxItemPrimitive
    className={cx(
      "relative flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm in-data-[presentation=sheet]:min-h-11 in-data-[presentation=sheet]:px-3 outline-none select-none data-highlighted:bg-foreground/10 data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 pe-8",
      className
    )}
    {...props}
  />
);

const MenuRadioGroup = ({
  className,
  ...props
}: ComponentProps<typeof MenuRadioGroupPrimitive>) => (
  <MenuRadioGroupPrimitive className={cx("", className)} {...props} />
);

const MenuRadioItem = ({
  className,
  ...props
}: ComponentProps<typeof MenuRadioItemPrimitive>) => (
  <MenuRadioItemPrimitive
    className={cx(
      "relative flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm in-data-[presentation=sheet]:min-h-11 in-data-[presentation=sheet]:px-3 outline-none select-none data-highlighted:bg-foreground/10 data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 pe-8",
      className
    )}
    {...props}
  />
);

const MenuItemIndicator = ({
  className,
  children,
  ...props
}: ComponentProps<typeof MenuItemIndicatorPrimitive>) => (
  <MenuItemIndicatorPrimitive
    className={cx(
      "absolute inset-e-2 flex size-4 items-center justify-center",
      className
    )}
    {...props}
  >
    {children ?? <CheckIcon aria-hidden />}
  </MenuItemIndicatorPrimitive>
);

const MenuItemIcon = ({
  className,
  ...props
}: ComponentProps<typeof MenuItemIconPrimitive>) => (
  <MenuItemIconPrimitive
    className={cx("text-muted-foreground", className)}
    {...props}
  />
);

const MenuSubTrigger = ({
  className,
  children,
  ref,
  ...props
}: ComponentProps<typeof MenuSubTriggerPrimitive>) => {
  const attach = subGuard.useTrigger(ref, false);

  return (
    <MenuSubTriggerPrimitive
      className={cx(
        "relative flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm in-data-[presentation=sheet]:min-h-11 in-data-[presentation=sheet]:px-3 outline-none select-none data-highlighted:bg-foreground/10 data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-open:bg-foreground/10",
        className
      )}
      ref={attach}
      {...props}
    >
      {typeof children === "function" ? (
        children
      ) : (
        <>
          {children}
          <CaretRightIcon aria-hidden className="ms-auto rtl:rotate-180" />
        </>
      )}
    </MenuSubTriggerPrimitive>
  );
};

const MenuShortcut = ({
  className,
  ...props
}: ComponentProps<typeof MenuShortcutPrimitive>) => (
  <MenuShortcutPrimitive
    className={cx(
      "ms-auto ps-4 text-xs tracking-widest text-muted-foreground",
      className
    )}
    {...props}
  />
);

const MenuGroup = ({
  className,
  ...props
}: ComponentProps<typeof MenuGroupPrimitive>) => (
  <MenuGroupPrimitive className={cx("", className)} {...props} />
);

const MenuGroupLabel = ({
  className,
  ...props
}: ComponentProps<typeof MenuGroupLabelPrimitive>) => (
  <MenuGroupLabelPrimitive
    className={cx(
      "px-1.5 py-1 text-xs font-medium text-muted-foreground",
      className
    )}
    {...props}
  />
);

const MenuSeparator = ({
  className,
  ...props
}: ComponentProps<typeof MenuSeparatorPrimitive>) => (
  <MenuSeparatorPrimitive
    className={cx("-mx-1 my-1 h-px bg-border", className)}
    {...props}
  />
);

const Menu = ({
  onOpenChange,
  ...props
}: ComponentProps<typeof MenuPrimitive>) => {
  const { triggers, guard } = triggerGuard.useGuard();

  return (
    <triggerGuard.Triggers value={triggers}>
      <MenuPrimitive
        onOpenChange={guard(onOpenChange)}
        presentation="auto"
        {...props}
      />
    </triggerGuard.Triggers>
  );
};

const MenuItems = (props: ComponentProps<typeof MenuItemsPrimitive>) => (
  <MenuItemsPrimitive {...props} />
);

const MenuSub = ({
  onOpenChange,
  ...props
}: ComponentProps<typeof MenuSubPrimitive>) => {
  const { triggers, guard } = subGuard.useGuard();

  return (
    <subGuard.Triggers value={triggers}>
      <MenuSubPrimitive onOpenChange={guard(onOpenChange)} {...props} />
    </subGuard.Triggers>
  );
};

const MenuContent = ({
  className,
  ...props
}: ComponentProps<typeof MenuContentPrimitive>) => (
  <MenuContentPrimitive
    className={cx(
      "origin-(--transform-origin) dark isolate rounded-lg border-0 inset-ring-0 bg-popover/70 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none backdrop-blur-2xl backdrop-saturate-150 max-h-(--available-height) min-w-32 overflow-y-auto overscroll-contain scrollbar-none p-1 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-[presentation=sheet]:mx-auto data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-lg data-[presentation=sheet]:bg-popover data-[presentation=sheet]:p-2 data-[presentation=sheet]:pb-[max(0.5rem,env(safe-area-inset-bottom))] data-[presentation=sheet]:data-starting-style:scale-100 data-[presentation=sheet]:data-starting-style:opacity-100 data-[presentation=sheet]:data-ending-style:scale-100 data-[presentation=sheet]:data-ending-style:opacity-100",
      className
    )}
    {...props}
  />
);

export {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuContextTrigger,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuItemIcon,
  MenuItemIndicator,
  MenuItems,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
};
