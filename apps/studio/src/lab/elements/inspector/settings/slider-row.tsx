import {
  Slider,
  SliderControl,
  SliderIndicator,
  SliderThumb,
  SliderTrack,
  SliderValue,
} from "@ui-sdk/react/slider";
import { useCallback, useMemo } from "react";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { LABEL, ROW } from "@/lab/elements/inspector/settings/row";
import { cx } from "@/lib/cx";

/** A value as it is ordered: a word, like `auto`, before the numbers. */
const orderOf = (value: string) => {
  const number = Number(value);
  return Number.isNaN(number) ? Number.NEGATIVE_INFINITY : number;
};

/** The shares of the row its name and its value lie over: no step is marked there. */
const CLEAR = [0.35, 0.85] as const;

/** A setting with values in order: the row is the slider, filled up to its value, its name and its value over the fill. */
export function SliderRow({
  description,
  label,
  name,
  onValueChange,
  options,
  value,
}: {
  description: string;
  label: string;
  /** Handed back with the value, for one handler of several rows. */
  name: string;
  onValueChange: (value: string, name: string) => void;
  options: { label: string; value: string }[];
  value: string;
}) {
  const steps = useMemo(
    () =>
      options.toSorted((a, b) => {
        const [first, second] = [orderOf(a.value), orderOf(b.value)];
        return first === second ? 0 : first - second;
      }),
    [options]
  );
  const last = steps.length - 1;
  const at = steps.findIndex((step) => step.value === value);
  const change = useCallback(
    (index: number) => {
      const step = steps[index];
      if (step) {
        onValueChange(step.value, name);
      }
    },
    [name, onValueChange, steps]
  );
  const format = useCallback(
    (index: number) => steps[index]?.label ?? "",
    [steps]
  );
  // In hand, the name steps aside while the handle passes over it.
  const under = at > 0 && at / last < CLEAR[0];
  return (
    <Field
      className={cx(
        ROW,
        "group/row justify-between overflow-hidden has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
      )}
      title={description}
    >
      <FieldLabel
        className={cx(
          `${LABEL} pointer-events-none relative z-1 ps-1.5 transition-opacity`,
          under ? "group-has-data-dragging/row:opacity-0" : undefined
        )}
      >
        {label}
      </FieldLabel>
      <Slider
        className="contents"
        format={format}
        largeStep={1}
        max={last}
        min={0}
        onValueChange={change}
        step={1}
        value={Math.max(at, 0)}
      >
        <SliderControl className="absolute inset-0 cursor-ew-resize touch-none select-none">
          <SliderTrack className="mx-1.5 h-full">
            <SliderIndicator className="-ms-1.5 box-content h-full rounded-lg bg-foreground/[0.12] pe-3" />
            {steps.map((step, index) =>
              index / last > CLEAR[0] && index / last < CLEAR[1] ? (
                <span
                  aria-hidden
                  className="absolute top-1/2 size-0.75 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/30 opacity-0 transition-opacity group-hover/row:opacity-100"
                  key={step.value}
                  style={{ insetInlineStart: `${(index / last) * 100}%` }}
                />
              ) : null
            )}
            <SliderThumb className="h-5 w-0.75 rounded-full bg-foreground/30 outline-none transition-[background-color,height] group-hover/row:bg-foreground/65 data-dragging:h-6 data-dragging:bg-foreground" />
          </SliderTrack>
        </SliderControl>
        <SliderValue className="pointer-events-none relative z-1 font-medium text-foreground tabular-nums" />
      </Slider>
      <FieldDescription className="sr-only">{description}</FieldDescription>
    </Field>
  );
}
