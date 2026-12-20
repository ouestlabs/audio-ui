import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import { cva, type VariantProps } from "class-variance-authority";
import { type ComponentProps, useId } from "react";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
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
  hint,
  icon,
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
      <span className="cn-setting-field-label">
        {icon ? (
          <GlyphIcon
            aria-hidden="true"
            className="cn-setting-field-icon"
            glyph={icon}
          />
        ) : null}
        {label}
      </span>
      {hint ? (
        <Tooltip toggleable>
          <TooltipTrigger
            aria-label={`About ${label}`}
            className="cn-setting-field-hint"
            data-part="setting-field-hint"
          >
            <GlyphIcon aria-hidden="true" className="size-3.5" glyph={info} />
          </TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      ) : null}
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
