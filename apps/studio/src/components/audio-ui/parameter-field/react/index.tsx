import { ArrowsHorizontalIcon } from "@phosphor-icons/react";
import type { ChangeDetails } from "@ui-sdk/core";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  bindReset,
  bindTypedValue,
  type FieldReset,
  type TypedValue,
  typedValueOf,
} from "@/components/audio-ui/parameter-field/core";
import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
  NumberInputScrubArea,
  NumberInputScrubAreaCursor,
} from "@/components/ui/number-input/react";
import { cn } from "@/lib/utils";

/** How the parts of the field are drawn, beyond the number input's: its name, its unit, the strip a scrub starts on. A custom element of a page wears the same. */
export const parameterFieldParts = Object.freeze({
  control: "text-end font-mono",
  label: "font-normal text-muted-foreground text-xs uppercase tracking-wide",
  scrub: "px-1.5",
  unit: "font-normal text-muted-foreground",
});

/** How many digits after the point a step needs: 0.01 needs two. */
function decimalsOf(step: number) {
  const text = String(step);
  const point = text.indexOf(".");
  return point < 0 ? 0 : text.length - point - 1;
}

/** Steppers whose steps mean more than minus and plus, such as a zoom's: their names, and glyphs in place of − and +. */
export interface ParameterFieldSteppers {
  decrement: string;
  icons?: { decrement: ReactNode; increment: ReactNode };
  increment: string;
}

export interface ParameterFieldProps {
  className?: string;
  /** The value it starts at, when it keeps its own value, and what a double click on its label or its unit returns it to. With none, it starts at `min`, or 0, and has no reset. */
  defaultValue?: number;
  disabled?: boolean;
  /** How the value is shown and read back, as `Intl.NumberFormat` takes it: a sign, a percent, a unit Intl knows. */
  format?: Intl.NumberFormatOptions;
  /** Keeps the label out of sight: it still names the field. @default false */
  hideLabel?: boolean;
  /** Names the field, shown at its start unless `hideLabel`: drag it to scrub. */
  label: string;
  /** The step of Shift, the Page keys, and a scrub with Shift held. @default step × 10 */
  largeStep?: number;
  /** The language numbers are written and read in, `"fr"` for `1,5`. @default the page's */
  locale?: string;
  max?: number;
  min?: number;
  /** Every change, as a scrub or a step goes; a typed value once it is committed. */
  onValueChange?: (value: number, details: ChangeDetails) => void;
  /** A gesture that changed the value ended: a scrub let go, a step, a typed value committed, a reset. */
  onValueCommit?: (value: number) => void;
  /** Reads a value typed in its unit, as the parameter does (`2k`, `2 kHz`), or returns `undefined` for text that is no value: the field then takes the letters of a unit, and refuses such text on Enter with the range it takes. */
  parse?: (text: string) => number | undefined;
  /** Digits after the point. @default as many as `step` has, or as `format` says when it is given */
  precision?: number;
  /**
   * Which way a drag on the label or the unit moves the value: sideways
   * (right is more) or up and down (up is more). `false` for no scrubbing.
   * @default "horizontal"
   */
  scrub?: "horizontal" | "vertical" | false;
  /** Pixels of drag per step when scrubbing. @default 4 */
  scrubSensitivity?: number;
  /** What the field shows at its start, when the label is longer than the room: "Start" for "Clip start". @default label */
  shortLabel?: string;
  /** "sm" for a dense panel. @default "default" */
  size?: "default" | "sm";
  /** The step of Alt, and of a scrub with Alt held. @default step ÷ 10 */
  smallStep?: number;
  /** @default 1 */
  step?: number;
  /** Adds a decrement and an increment button either side, named "Decrease" and "Increase" and the label, or as given. @default false */
  steppers?: boolean | ParameterFieldSteppers;
  /** The unit after the value, such as "dB", "Hz" or "BPM", for a unit `Intl` doesn't know: drag it to scrub. */
  unit?: ReactNode;
  /** The value, when it is held outside. */
  value?: number;
}

const SCRUB_CURSOR = (
  <NumberInputScrubAreaCursor className="drop-shadow-sm">
    <ArrowsHorizontalIcon className="size-5" />
  </NumberInputScrubAreaCursor>
);

/**
 * A parameter's value as a field, the way a DAW shows one: type it and press
 * Enter, step it with the arrows (Shift for a large step, Alt for a small
 * one) and the Page keys, or drag its label or its unit to scrub it, one step
 * every few pixels, Shift and Alt held for coarse and fine; a double click on
 * either returns it to `defaultValue`. Numbers are written and read by
 * `Intl.NumberFormat`, in the reader's language. Typing is held until it is
 * committed, so a half-typed number never reaches `onValueChange`, and the
 * wheel never changes it. Controlled with `value`, or keeping its own from
 * `defaultValue`.
 */
export function ParameterField({
  className,
  defaultValue,
  disabled = false,
  format,
  hideLabel = false,
  label,
  largeStep,
  locale,
  max,
  min,
  onValueChange,
  onValueCommit,
  parse,
  precision,
  scrub = "horizontal",
  scrubSensitivity = 4,
  shortLabel,
  size = "default",
  smallStep,
  step = 1,
  steppers = false,
  unit,
  value: valueProp,
}: ParameterFieldProps) {
  const [own, setOwn] = useState(defaultValue ?? min ?? 0);
  const value = valueProp ?? own;
  const digits = precision ?? decimalsOf(step);
  // A format given says how many digits itself, unless a precision is asked for too.
  const shown = useMemo<Intl.NumberFormatOptions>(
    () => ({
      ...(format && precision === undefined
        ? {}
        : { maximumFractionDigits: digits, minimumFractionDigits: digits }),
      // 1200 Hz, as a DAW shows it, not 1,200.
      useGrouping: false,
      ...format,
    }),
    [digits, format, precision]
  );

  // What typing reads with, as the props are now: asked at each key, so the field binds once.
  const typing = useRef<TypedValue | undefined>(undefined);
  useEffect(() => {
    typing.current = parse
      ? typedValueOf({
          format: shown,
          locale,
          max,
          min,
          parse,
          unit: typeof unit === "string" ? unit : undefined,
          value,
        })
      : undefined;
  });

  const handleValueChange = useCallback(
    (next: number | null, details: ChangeDetails) => {
      // While it is being typed the field keeps its own text.
      if (next === null || details.reason === "input-change") {
        return;
      }
      onValueChange?.(next, details);
      if (valueProp === undefined && !details.canceled) {
        setOwn(next);
      }
    },
    [onValueChange, valueProp]
  );

  const handleCommit = useCallback(
    (next: number | null) => {
      if (next !== null) {
        onValueCommit?.(next);
      }
    },
    [onValueCommit]
  );

  // What a double click on the label or the unit returns to, as the props are now.
  const resetting = useRef<FieldReset | undefined>(undefined);
  useEffect(() => {
    resetting.current = {
      defaultValue,
      disabled,
      onValueChange: handleValueChange,
      onValueCommit: handleCommit,
      value,
    };
  });
  const bind = useCallback((root: HTMLDivElement | null) => {
    if (!root) {
      return;
    }
    const stops = [
      bindTypedValue(root, () => typing.current),
      bindReset(root, () => resetting.current),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, []);

  const scrubbing = (content: ReactNode) =>
    scrub && !disabled ? (
      <NumberInputScrubArea
        className={cn(
          parameterFieldParts.scrub,
          scrub === "vertical" ? "cursor-ns-resize" : "cursor-ew-resize"
        )}
        orientation={scrub}
        pixelsPerStep={scrubSensitivity}
      >
        {content}
        {SCRUB_CURSOR}
      </NumberInputScrubArea>
    ) : (
      <span className={parameterFieldParts.scrub}>{content}</span>
    );

  const small = size === "sm";
  const stepperNames =
    typeof steppers === "object"
      ? steppers
      : { decrement: `Decrease ${label}`, increment: `Increase ${label}` };
  const stepperIcons =
    typeof steppers === "object" ? steppers.icons : undefined;
  return (
    <NumberInput
      className={cn("w-auto min-w-0", className)}
      data-part="parameter-field"
      data-size={size}
      disabled={disabled}
      format={shown}
      largeStep={largeStep ?? step * 10}
      locale={locale}
      max={max}
      min={min}
      onValueChange={handleValueChange}
      onValueCommit={handleCommit}
      ref={bind}
      smallStep={smallStep ?? step / 10}
      step={step}
      value={value}
      wheel={false}
    >
      <NumberInputGroup className={cn(small && "h-7 text-xs")}>
        {hideLabel
          ? null
          : scrubbing(
              <span
                className={cn(
                  parameterFieldParts.label,
                  small && "text-[0.625rem]"
                )}
              >
                {shortLabel ?? label}
              </span>
            )}
        {steppers ? (
          <NumberInputDecrement aria-label={stepperNames.decrement}>
            {stepperIcons?.decrement}
          </NumberInputDecrement>
        ) : null}
        <NumberInputControl
          aria-label={label}
          className={cn(parameterFieldParts.control, small && "md:text-xs")}
        />
        {unit === undefined
          ? null
          : scrubbing(<span className={parameterFieldParts.unit}>{unit}</span>)}
        {steppers ? (
          <NumberInputIncrement aria-label={stepperNames.increment}>
            {stepperIcons?.increment}
          </NumberInputIncrement>
        ) : null}
      </NumberInputGroup>
    </NumberInput>
  );
}
