import { cva, type VariantProps } from "class-variance-authority";
import { type ComponentProps, useId } from "react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/registry/lib/utils";

const switchFieldVariants = cva("cn-setting-field cn-switch-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** What a switch field takes: its name, the switch's options (`checked`, `defaultChecked`, `onCheckedChange`, `disabled`), and its size. */
export interface SwitchFieldProps
  extends Omit<ComponentProps<typeof Switch>, "children" | "size">,
    VariantProps<typeof switchFieldVariants> {
  /** Its name, at the start of the field: the switch's accessible name too. */
  label: string;
}

/**
 * A setting on or off as a field: its name at the start, the style's switch
 * at the end. A press anywhere in the field toggles it, Space toggles the
 * switch, which takes the focus. Shaped as the style's input, as a slider
 * field is, so that a panel of both is one column of fields.
 */
export function SwitchField({
  className,
  disabled,
  id,
  label,
  size,
  ...props
}: SwitchFieldProps) {
  const own = useId();
  const switchId = id ?? own;
  return (
    <label
      className={cn(switchFieldVariants({ size }), className)}
      data-disabled={disabled ? "" : undefined}
      data-part="switch-field"
      htmlFor={switchId}
    >
      <span className="cn-setting-field-label">{label}</span>
      <Switch
        className="cn-switch-field-switch"
        disabled={disabled}
        id={switchId}
        size={size === "sm" ? "sm" : "default"}
        {...props}
      />
    </label>
  );
}

export { switchFieldVariants };
