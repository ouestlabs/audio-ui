import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import {
  SelectArrow as SelectArrowPrimitive,
  SelectClear as SelectClearPrimitive,
  SelectContent as SelectContentPrimitive,
  SelectEmpty as SelectEmptyPrimitive,
  SelectGroupLabel as SelectGroupLabelPrimitive,
  SelectGroup as SelectGroupPrimitive,
  SelectInput as SelectInputPrimitive,
  SelectItemIcon as SelectItemIconPrimitive,
  SelectItemIndicator as SelectItemIndicatorPrimitive,
  SelectItem as SelectItemPrimitive,
  SelectItems as SelectItemsPrimitive,
  SelectItemText as SelectItemTextPrimitive,
  SelectLabel as SelectLabelPrimitive,
  SelectList as SelectListPrimitive,
  Select as SelectPrimitive,
  SelectSelectAll as SelectSelectAllPrimitive,
  SelectSeparator as SelectSeparatorPrimitive,
  SelectStatus as SelectStatusPrimitive,
  SelectTrigger as SelectTriggerPrimitive,
  SelectValueIcon as SelectValueIconPrimitive,
  SelectValue as SelectValuePrimitive,
} from "@ui-sdk/react/select";
import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

const SelectLabel = ({
  className,
  ...props
}: ComponentProps<typeof SelectLabelPrimitive>) => (
  <SelectLabelPrimitive
    className={cx(
      "flex items-center gap-2 text-sm leading-none font-medium select-none data-disabled:opacity-50",
      className
    )}
    {...props}
  />
);

/** `size="sm"` is what the registry's items ask of a trigger. */
const SelectTrigger = ({
  className,
  children,
  size = "default",
  ...props
}: ComponentProps<typeof SelectTriggerPrimitive> & {
  size?: "default" | "sm";
}) => (
  <SelectTriggerPrimitive
    className={
      props.render
        ? className
        : cx(
            "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-2.5 text-sm transition-[color,background-color,border-color,box-shadow,opacity,translate,scale] select-none hover:bg-muted aria-expanded:bg-muted dark:inset-ring-input outline-none focus-visible:inset-ring-foreground/50 dark:focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 w-fit min-w-36 justify-between font-normal data-placeholder:text-foreground/60 data-[size=sm]:h-7 data-[size=sm]:min-w-28 data-[size=sm]:text-[0.8rem]",
            className
          )
    }
    data-size={size}
    {...props}
  >
    {typeof children === "function" ? (
      children
    ) : (
      <>
        {children}
        <CaretDownIcon aria-hidden className="text-muted-foreground" />
      </>
    )}
  </SelectTriggerPrimitive>
);

const SelectValue = ({
  className,
  ...props
}: ComponentProps<typeof SelectValuePrimitive>) => (
  <SelectValuePrimitive className={cx("truncate", className)} {...props} />
);

const SelectValueIcon = ({
  className,
  ...props
}: ComponentProps<typeof SelectValueIconPrimitive>) => (
  <SelectValueIconPrimitive className={cx("", className)} {...props} />
);

const SelectClear = ({
  className,
  ...props
}: ComponentProps<typeof SelectClearPrimitive>) => (
  <SelectClearPrimitive
    className={cx(
      "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
      className
    )}
    {...props}
  />
);

const SelectArrow = ({
  className,
  ...props
}: ComponentProps<typeof SelectArrowPrimitive>) => (
  <SelectArrowPrimitive
    className={cx("size-2 rotate-45 bg-popover", className)}
    {...props}
  />
);

const SelectInput = ({
  className,
  ...props
}: ComponentProps<typeof SelectInputPrimitive>) => (
  <SelectInputPrimitive
    className={cx(
      "h-8 w-full min-w-0 rounded-lg border border-transparent inset-ring bg-clip-padding inset-ring-transparent bg-input/50 px-2.5 py-1 text-base transition-colors placeholder:text-foreground/60 md:text-sm outline-none focus-visible:inset-ring-foreground/50 focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-invalid:inset-ring-destructive data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50",
      className
    )}
    {...props}
  />
);

const SelectList = ({
  className,
  ...props
}: ComponentProps<typeof SelectListPrimitive>) => (
  <SelectListPrimitive className={cx("flex flex-col", className)} {...props} />
);

const SelectItem = ({
  className,
  ...props
}: ComponentProps<typeof SelectItemPrimitive>) => (
  <SelectItemPrimitive
    className={cx(
      "relative flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm in-data-[presentation=sheet]:min-h-11 in-data-[presentation=sheet]:px-3 outline-none select-none data-highlighted:bg-foreground/10 data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 pe-8",
      className
    )}
    {...props}
  />
);

const SelectItemIndicator = ({
  className,
  children,
  ...props
}: ComponentProps<typeof SelectItemIndicatorPrimitive>) => (
  <SelectItemIndicatorPrimitive
    className={cx(
      "absolute inset-e-2 flex size-4 items-center justify-center",
      className
    )}
    {...props}
  >
    {children ?? <CheckIcon aria-hidden />}
  </SelectItemIndicatorPrimitive>
);

const SelectItemIcon = ({
  className,
  ...props
}: ComponentProps<typeof SelectItemIconPrimitive>) => (
  <SelectItemIconPrimitive
    className={cx("text-muted-foreground", className)}
    {...props}
  />
);

const SelectItemText = ({
  className,
  ...props
}: ComponentProps<typeof SelectItemTextPrimitive>) => (
  <SelectItemTextPrimitive className={cx("truncate", className)} {...props} />
);

const SelectSelectAll = ({
  className,
  ...props
}: ComponentProps<typeof SelectSelectAllPrimitive>) => (
  <SelectSelectAllPrimitive
    className={cx(
      "relative flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-none select-none data-highlighted:bg-foreground/10 data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 pe-8",
      className
    )}
    {...props}
  />
);

const SelectGroup = ({
  className,
  ...props
}: ComponentProps<typeof SelectGroupPrimitive>) => (
  <SelectGroupPrimitive className={cx("", className)} {...props} />
);

const SelectGroupLabel = ({
  className,
  ...props
}: ComponentProps<typeof SelectGroupLabelPrimitive>) => (
  <SelectGroupLabelPrimitive
    className={cx(
      "px-1.5 py-1 text-xs font-medium text-muted-foreground",
      className
    )}
    {...props}
  />
);

const SelectSeparator = ({
  className,
  ...props
}: ComponentProps<typeof SelectSeparatorPrimitive>) => (
  <SelectSeparatorPrimitive
    className={cx("-mx-1 my-1 h-px bg-border", className)}
    {...props}
  />
);

const SelectEmpty = ({
  className,
  ...props
}: ComponentProps<typeof SelectEmptyPrimitive>) => (
  <SelectEmptyPrimitive
    className={cx(
      "py-6 text-center text-sm text-muted-foreground empty:hidden",
      className
    )}
    {...props}
  />
);

const SelectStatus = ({
  className,
  ...props
}: ComponentProps<typeof SelectStatusPrimitive>) => (
  <SelectStatusPrimitive
    className={cx(
      "px-1.5 py-1 text-xs font-medium text-muted-foreground empty:hidden",
      className
    )}
    {...props}
  />
);

/** The registry's items give their choices as a readonly list. */
const Select = <T = string, Multiple extends boolean | undefined = false>({
  items,
  ...props
}: Omit<ComponentProps<typeof SelectPrimitive<T, Multiple>>, "items"> & {
  items?:
    | ComponentProps<typeof SelectPrimitive<T, Multiple>>["items"]
    | readonly unknown[];
}) => (
  <SelectPrimitive<T, Multiple>
    items={
      items as ComponentProps<typeof SelectPrimitive<T, Multiple>>["items"]
    }
    presentation="auto"
    {...(props as ComponentProps<typeof SelectPrimitive<T, Multiple>>)}
  />
);

const SelectItems = (props: ComponentProps<typeof SelectItemsPrimitive>) => (
  <SelectItemsPrimitive {...props} />
);

const SelectContent = ({
  className,
  ...props
}: ComponentProps<typeof SelectContentPrimitive>) => (
  <SelectContentPrimitive
    className={cx(
      "origin-(--transform-origin) dark isolate rounded-lg border-0 inset-ring-0 bg-popover/70 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none backdrop-blur-2xl backdrop-saturate-150 max-h-(--available-height) min-w-(--anchor-width) overflow-y-auto scrollbar-none overscroll-contain p-1 data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-lg data-[presentation=sheet]:mx-auto data-[presentation=sheet]:bg-popover data-[presentation=sheet]:p-2 data-[presentation=sheet]:pb-[max(0.5rem,env(safe-area-inset-bottom))]",
      className
    )}
    {...props}
  />
);

export {
  Select,
  SelectArrow,
  SelectClear,
  SelectContent,
  SelectEmpty,
  SelectGroup,
  SelectGroupLabel,
  SelectInput,
  SelectItem,
  SelectItemIcon,
  SelectItemIndicator,
  SelectItems,
  SelectItemText,
  SelectLabel,
  SelectList,
  SelectSelectAll,
  SelectSeparator,
  SelectStatus,
  SelectTrigger,
  SelectValue,
  SelectValueIcon,
};
