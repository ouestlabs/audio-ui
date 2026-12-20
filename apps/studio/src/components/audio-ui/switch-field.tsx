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
import { cn } from "@/lib/utils";

const switchFieldVariants = cva(
  "relative flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden text-xs h-8 rounded-lg px-2.5 bg-foreground/5 inset-ring inset-ring-foreground/5 has-[:focus-visible:not([data-part=setting-field-hint])]:ring-3 has-[:focus-visible:not([data-part=setting-field-hint])]:ring-ring/50 data-disabled:opacity-50 cursor-pointer select-none has-[:focus-visible:not([data-part=setting-field-hint])]:ring-0",
  {
    defaultVariants: { size: "default" },
    variants: {
      size: {
        default: "",
        sm: "h-7 px-2",
      },
    },
  }
);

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
      <span className="pointer-events-none relative z-1 min-w-0 truncate font-medium text-foreground/70">
        {icon ? (
          <GlyphIcon
            aria-hidden="true"
            className="me-1.5 inline-block size-3.5 shrink-0 align-[-0.175em]"
            glyph={icon}
          />
        ) : null}
        {label}
      </span>
      {hint ? (
        <Tooltip toggleable>
          <TooltipTrigger
            aria-label={`About ${label}`}
            className="relative z-1 -ms-2 me-auto flex size-4 shrink-0 cursor-help items-center justify-center rounded-md text-muted-foreground outline-none transition-colors duration-100 before:absolute before:-inset-1.5 hover:text-foreground focus-visible:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 in-data-multiline:absolute in-data-multiline:end-2.5 in-data-multiline:top-2 in-data-multiline:m-0 motion-reduce:transition-none"
            data-part="setting-field-hint"
          >
            <GlyphIcon aria-hidden="true" className="size-3.5" glyph={info} />
          </TooltipTrigger>
          <TooltipContent>{hint}</TooltipContent>
        </Tooltip>
      ) : null}
      <Switch
        className="relative z-1 shrink-0"
        disabled={disabled}
        id={switchId}
        size={size === "sm" ? "sm" : "default"}
        {...props}
      />
    </label>
  );
}

export { switchFieldVariants };
