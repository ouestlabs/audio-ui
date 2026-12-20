import type { Glyph } from "@audio-ui/icons";
import { info, link } from "@audio-ui/icons/glyphs";
import { GlyphIcon } from "@audio-ui/icons/react";
import {
  NumberInput,
  NumberInputControl,
  NumberInputScrubArea,
} from "@ui-sdk/react/number-input";
import { Toggle } from "@ui-sdk/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useId,
  useRef,
  useState,
} from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/registry/lib/utils";

const vectorFieldVariants = cva("cn-setting-field cn-vector-field", {
  defaultVariants: { size: "default" },
  variants: {
    size: {
      default: "",
      sm: "cn-setting-field-size-sm",
    },
  },
});

/** The letters of the axes, when the field is given none. */
const AXES = ["X", "Y", "Z", "W"];

/** What a vector field takes: its name, its values, their range and step, the link, and its size. */
export interface VectorFieldProps
  extends VariantProps<typeof vectorFieldVariants> {
  className?: string;
  /** The values at first, one an axis, when the field keeps its own: two to four of them. */
  defaultValue?: readonly number[];
  disabled?: boolean;
  /** A short note on what the setting does, shown by an info button after its name. */
  hint?: string;
  /** A glyph before its name, from `@audio-ui/icons`. */
  icon?: Glyph;
  /** Its name, at the start of the field: each axis is named after it and its letter. */
  label: string;
  /** The letters of the axes, which a drag scrubs. @default ["X", "Y", "Z", "W"] */
  labels?: readonly string[];
  /** A toggle before the axes that, pressed, keeps their proportions: one axis scaled scales the others. */
  linkable?: boolean;
  max?: number;
  min?: number;
  /** Every change of one axis, as the whole vector. */
  onValueChange?: (value: number[]) => void;
  /** A gesture that changed it ended: a scrub let go, a step, a value typed. */
  onValueCommit?: (value: number[]) => void;
  /** @default 1 */
  step?: number;
  /** The values, one an axis, when they are held outside. */
  value?: readonly number[];
}

/** `value` on the grid of `step` from `min`, held to the range: a linked axis stays on the values its keys reach. */
const onStep = (
  value: number,
  { max, min, step }: { max?: number; min?: number; step: number }
) => {
  const base = min ?? 0;
  const snapped = base + Math.round((value - base) / step) * step;
  return Number(
    Math.min(
      max ?? Number.POSITIVE_INFINITY,
      Math.max(min ?? Number.NEGATIVE_INFINITY, snapped)
    ).toPrecision(12)
  );
};

/** The vector with axis `index` at `next`: alone, or, when linked, with the others scaled as much from the proportions they were linked in, on the step and in the range. An axis linked at zero moves alone. */
function moved(
  vector: readonly number[],
  index: number,
  next: number,
  proportions: readonly number[] | null,
  grid: { max?: number; min?: number; step: number }
) {
  const from = proportions?.[index] ?? 0;
  if (!proportions || from === 0) {
    return vector.map((value, i) => (i === index ? next : value));
  }
  const ratio = next / from;
  return vector.map((value, i) =>
    i === index ? next : onStep((proportions[i] ?? value) * ratio, grid)
  );
}

/**
 * A setting that is two to four numbers as a field, a position or a size: its
 * name at the start, an axis a number at the end, each with its letter, which
 * a drag scrubs as a parameter field's label does. The arrows step the axis
 * focused, Shift by ten steps; a value is typed in place. With `linkable`, a
 * toggle keeps the axes' proportions, as a size's width and height.
 */
export function VectorField({
  className,
  defaultValue = [0, 0],
  disabled,
  hint,
  icon,
  label,
  labels = AXES,
  linkable = false,
  max,
  min,
  onValueChange,
  onValueCommit,
  size,
  step = 1,
  value,
}: VectorFieldProps) {
  const id = useId();
  const [own, setOwn] = useState<readonly number[]>(defaultValue);
  const vector = value ?? own;
  // The vector as it was linked, which the axes keep the proportions of; null when they move alone.
  const [proportions, setProportions] = useState<readonly number[] | null>(
    null
  );
  // The vector a change starts from: the latest, as the next change of a scrub comes before a render.
  const latest = useRef(vector);
  latest.current = vector;
  const toggleLink = useCallback((pressed: boolean) => {
    setProportions(pressed ? latest.current : null);
  }, []);
  const change = useCallback(
    (index: number, next: number | null) => {
      if (next === null) {
        return;
      }
      const updated = moved(latest.current, index, next, proportions, {
        max,
        min,
        step,
      });
      latest.current = updated;
      setOwn(updated);
      onValueChange?.(updated);
    },
    [max, min, onValueChange, proportions, step]
  );
  // The scrub under way: Escape gives it up, the vector back where the press found it.
  const scrub = useRef<{ canceled: boolean } | null>(null);
  const commit = useCallback(() => {
    // A scrub given up commits nothing.
    if (!scrub.current?.canceled) {
      onValueCommit?.([...latest.current]);
    }
  }, [onValueCommit]);
  const scrubFrom = useCallback(
    (down: ReactPointerEvent<HTMLElement>) => {
      if (down.button !== 0 || disabled) {
        return;
      }
      const from = latest.current;
      const doc = down.currentTarget.ownerDocument;
      const view = doc.defaultView ?? window;
      const gesture = { canceled: false };
      scrub.current = gesture;
      const stop = () => {
        doc.removeEventListener("keydown", escape, true);
        doc.removeEventListener("pointerup", lift, true);
        doc.removeEventListener("pointercancel", lift, true);
      };
      const lift = (event: PointerEvent) => {
        if (event.pointerId === down.pointerId) {
          stop();
        }
      };
      const escape = (key: KeyboardEvent) => {
        if (key.key !== "Escape") {
          return;
        }
        key.preventDefault();
        key.stopPropagation();
        gesture.canceled = true;
        // The scrub ends as when the platform takes the pointer away, then the vector goes back.
        doc.dispatchEvent(
          new view.PointerEvent("pointercancel", { pointerId: down.pointerId })
        );
        latest.current = from;
        setOwn(from);
        onValueChange?.([...from]);
      };
      doc.addEventListener("keydown", escape, true);
      doc.addEventListener("pointerup", lift, true);
      doc.addEventListener("pointercancel", lift, true);
    },
    [disabled, onValueChange]
  );
  return (
    <div
      aria-labelledby={id}
      className={cn(vectorFieldVariants({ size }), className)}
      data-disabled={disabled ? "" : undefined}
      data-part="vector-field"
      data-size={size ?? "default"}
      role="group"
    >
      <span className="cn-setting-field-label" id={id}>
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
      <div className="cn-vector-field-axes">
        {linkable ? (
          <Toggle
            aria-label={`Link ${label}`}
            className="cn-vector-field-link"
            disabled={disabled}
            onPressedChange={toggleLink}
            pressed={proportions !== null}
          >
            <GlyphIcon aria-hidden="true" className="size-3.5" glyph={link} />
          </Toggle>
        ) : null}
        {vector.map((axis, index) => (
          <VectorFieldAxis
            disabled={disabled}
            index={index}
            key={labels[index] ?? AXES[index] ?? index}
            label={label}
            letter={labels[index] ?? AXES[index] ?? String(index + 1)}
            max={max}
            min={min}
            onChange={change}
            onCommit={commit}
            onScrub={scrubFrom}
            step={step}
            value={axis}
          />
        ))}
      </div>
    </div>
  );
}

interface VectorFieldAxisProps {
  disabled: boolean | undefined;
  index: number;
  label: string;
  letter: string;
  max: number | undefined;
  min: number | undefined;
  onChange: (index: number, next: number | null) => void;
  onCommit: () => void;
  /** A press on the letter, which starts a scrub. */
  onScrub: (down: ReactPointerEvent<HTMLElement>) => void;
  step: number;
  value: number;
}

/** One axis: its letter, which a drag scrubs, and its number. */
function VectorFieldAxis({
  disabled,
  index,
  label,
  letter,
  max,
  min,
  onChange,
  onCommit,
  onScrub,
  step,
  value,
}: VectorFieldAxisProps) {
  const change = useCallback(
    (next: number | null) => onChange(index, next),
    [index, onChange]
  );
  return (
    <NumberInput
      className="cn-vector-field-axis"
      disabled={disabled}
      largeStep={step * 10}
      max={max}
      min={min}
      onValueChange={change}
      onValueCommit={onCommit}
      step={step}
      value={value}
      wheel={false}
    >
      <NumberInputScrubArea
        aria-hidden="true"
        className="cn-vector-field-letter"
        onPointerDown={onScrub}
      >
        {letter}
      </NumberInputScrubArea>
      <NumberInputControl
        aria-label={`${label} ${letter}`}
        className="cn-vector-field-input"
      />
    </NumberInput>
  );
}

export { vectorFieldVariants };
