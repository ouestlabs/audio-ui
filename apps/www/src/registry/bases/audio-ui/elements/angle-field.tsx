import type { Glyph } from "@audio-ui/icons";
import { info } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/registry/lib/utils";
import { Knob } from "@/registry/primitives/knob/react";

const angleFieldVariants = cva("cn-setting-field cn-angle-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** Writes an angle in whole degrees: `90°`. */
const DEGREES: Intl.NumberFormatOptions = {
  maximumFractionDigits: 0,
  style: "unit",
  unit: "degree",
  unitDisplay: "narrow",
};

/** Reads a typed angle, with its unit or without: `90`, `90°`, `-45`. */
const readAngle = (text: string) => Number.parseFloat(text.replace(",", "."));

/** What an angle field takes: the knob's own options (`value`, `step`, `onValueChange`, `onValueCommit`…), its name and its size. */
export interface AngleFieldProps
  extends Omit<ComponentProps<typeof Knob.Root>, "children">,
    VariantProps<typeof angleFieldVariants> {
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: the dial's accessible name too. */
  label: string;
}

/**
 * A setting that is an angle as a field, a direction or a phase: its name,
 * then a dial that goes all the way round and the angle in degrees. A drag
 * around the dial turns it, the arrows step it (Shift by ten steps), a step
 * past 359° is 0° again, and a double click on the angle types it.
 */
export function AngleField({
  className,
  hint,
  icon,
  label,
  size,
  ...props
}: AngleFieldProps) {
  return (
    <Knob.Root
      className={cn(angleFieldVariants({ size }), className)}
      data-part="angle-field"
      data-size={size ?? "default"}
      defaultValue={0}
      editable
      format={DEGREES}
      // Shift and Page step ten steps, whatever the step.
      largeStep={(props.step ?? 1) * 10}
      max={360}
      min={0}
      parse={readAngle}
      wrap
      {...props}
    >
      <span aria-hidden="true" className="cn-setting-field-label">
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
      <div className="cn-angle-field-control">
        <Knob.Control className="cn-angle-field-dial">
          <Knob.Indicator className="cn-angle-field-arc" strokeWidth={5} />
          <Knob.Thumb aria-label={label} className="cn-angle-field-needle" />
        </Knob.Control>
        <Knob.Value aria-label={label} className="cn-angle-field-value" />
      </div>
    </Knob.Root>
  );
}

export { angleFieldVariants };
