import { createParts } from "@ui-sdk/react/primitive";
import { cva, type VariantProps } from "class-variance-authority";
import {
  type ComponentProps,
  type ComponentType,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import type { FaderPublicState } from "./core";
import { fader } from "./core";

/**
 * How each part of the fader is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the fader's props: the React fader applies
 * these classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework. The root carries `data-orientation`, `data-size`,
 * `data-marks` (`ticks` or `labels`) and `data-readout` (`auto` or `always`).
 */
export const faderParts = Object.freeze({
  fader:
    "group/fader relative data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-disabled:cursor-not-allowed data-[marks=ticks]:data-[orientation=horizontal]:pb-3 data-[marks=ticks]:data-[orientation=vertical]:ps-3 data-[marks=labels]:data-[orientation=horizontal]:pb-6 data-[marks=labels]:data-[orientation=vertical]:ps-10",
  "fader-control":
    "relative flex w-full touch-none select-none items-center data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-[var(--fader-min-height,10rem)] data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col data-[orientation=horizontal]:w-full data-[orientation=horizontal]:min-w-32 transition-opacity duration-150 ease-out motion-reduce:transition-none data-disabled:pointer-events-none data-disabled:opacity-50",
  "fader-track":
    "rounded-full bg-[color:var(--audio-groove,color-mix(in_oklab,var(--input)_90%,transparent))] relative grow cursor-pointer select-none overflow-hidden",
  "fader-indicator":
    "bg-[color:var(--audio-accent,var(--primary))] absolute select-none data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full data-[orientation=vertical]:bottom-0",
  "fader-scale":
    "pointer-events-none absolute group-data-[orientation=vertical]/fader:inset-y-0 group-data-[orientation=vertical]/fader:end-[calc(50%+0.75rem)] group-data-[orientation=horizontal]/fader:inset-x-0 group-data-[orientation=horizontal]/fader:top-[calc(50%+0.75rem)]",
  // A graduation is its tick, then its label: beside a vertical track the label reads first.
  "fader-mark":
    "flex items-center gap-1 group-data-[orientation=vertical]/fader:end-0 group-data-[orientation=vertical]/fader:translate-y-1/2 group-data-[orientation=vertical]/fader:flex-row-reverse group-data-[orientation=horizontal]/fader:-translate-x-1/2 group-data-[orientation=horizontal]/fader:flex-col",
  "fader-mark-tick":
    "bg-[color:var(--audio-print,color-mix(in_oklab,var(--muted-foreground)_40%,transparent))] transition-colors duration-150 ease-out in-data-[selected]:data-[color]:bg-[color:var(--audio-accent,var(--primary))] motion-reduce:transition-none group-data-[orientation=vertical]/fader:h-px group-data-[orientation=vertical]/fader:w-1.5 group-data-[orientation=horizontal]/fader:h-1.5 group-data-[orientation=horizontal]/fader:w-px",
  "fader-mark-label":
    "text-[10px] leading-none text-[color:var(--audio-print,var(--muted-foreground))] tabular-nums in-data-[selected]:text-[color:var(--audio-readout,var(--foreground))]",
  "fader-thumb":
    "border-ring border bg-[color:var(--audio-cap,var(--card))] transition-[color,box-shadow] hover:ring-2 hover:ring-ring/40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 motion-reduce:transition-none before:-inset-2 absolute z-10 block shrink-0 cursor-grab select-none outline-none before:absolute before:content-[''] active:cursor-grabbing data-disabled:pointer-events-none",
  "fader-thumb-inner":
    "flex h-full w-full items-center justify-center gap-0.5 data-[orientation=horizontal]:flex-row data-[orientation=vertical]:flex-col",
  "fader-thumb-mark":
    "bg-[color:var(--audio-accent,var(--primary))] opacity-50",
  // Beside the thumb, shown on demand while the fader is hovered, dragged or focused.
  "fader-value":
    "rounded-[min(var(--radius-sm),6px)] bg-[color:var(--audio-readout,var(--foreground))] px-1.5 py-0.5 font-medium text-[10px] text-[color:var(--audio-readout-ink,var(--background))] tabular-nums leading-none shadow-sm pointer-events-none absolute z-20 whitespace-nowrap data-editable:pointer-events-auto data-editable:cursor-text group-data-[orientation=vertical]/fader:start-full group-data-[orientation=vertical]/fader:top-1/2 group-data-[orientation=vertical]/fader:ms-2 group-data-[orientation=vertical]/fader:-translate-y-1/2 group-data-[orientation=horizontal]/fader:bottom-full group-data-[orientation=horizontal]/fader:left-1/2 group-data-[orientation=horizontal]/fader:mb-2 group-data-[orientation=horizontal]/fader:-translate-x-1/2 in-data-[readout=auto]:opacity-0 in-data-[readout=auto]:transition-opacity in-data-[readout=auto]:duration-150 in-data-[readout=auto]:ease-out in-data-[readout=auto]:motion-reduce:transition-none group-hover/fader:opacity-100 group-has-focus-visible/fader:opacity-100 group-has-data-dragging/fader:opacity-100 data-editing:opacity-100",
});

/** The parts whose look changes with the fader's `data-size`, by size. */
export const faderSizes = Object.freeze({
  "fader-track": Object.freeze({
    default:
      "data-[orientation=horizontal]:h-2 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-2",
    lg: "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-2.5",
    sm: "data-[orientation=horizontal]:h-1.5 data-[orientation=vertical]:h-full data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-1.5",
  }),
  "fader-thumb": Object.freeze({
    default:
      "rounded-[min(var(--radius-md),10px)] data-[orientation=horizontal]:h-4 data-[orientation=vertical]:h-6 data-[orientation=horizontal]:w-6 data-[orientation=vertical]:w-4",
    lg: "rounded-[min(var(--radius-lg),12px)] data-[orientation=horizontal]:h-5 data-[orientation=vertical]:h-7 data-[orientation=horizontal]:w-7 data-[orientation=vertical]:w-5",
    sm: "rounded-[min(var(--radius-sm),8px)] data-[orientation=horizontal]:h-3.5 data-[orientation=vertical]:h-5 data-[orientation=horizontal]:w-5 data-[orientation=vertical]:w-3.5",
  }),
  "fader-thumb-inner": Object.freeze({
    default:
      "data-[orientation=horizontal]:px-1.5 data-[orientation=horizontal]:py-1 data-[orientation=vertical]:px-1 data-[orientation=vertical]:py-1.5",
    lg: "data-[orientation=horizontal]:px-2 data-[orientation=horizontal]:py-1 data-[orientation=vertical]:px-1 data-[orientation=vertical]:py-2",
    sm: "data-[orientation=horizontal]:px-1 data-[orientation=horizontal]:py-0.5 data-[orientation=vertical]:px-0.5 data-[orientation=vertical]:py-1",
  }),
  "fader-thumb-mark": Object.freeze({
    default:
      "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-2.5",
    lg: "data-[orientation=horizontal]:h-3 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-3",
    sm: "data-[orientation=horizontal]:h-2.5 data-[orientation=vertical]:h-px data-[orientation=horizontal]:w-px data-[orientation=vertical]:w-2.5",
  }),
});

const noop = () => undefined;

/** The parts that are native inputs: `input`, `rulerInput`, `inputX`. */
const INPUT_PART = /input[xy]?$/i;

/**
 * The kernel listens to the native inputs itself, so React sees a `value` and
 * no `onChange`: this tells it the field is read elsewhere, and keeps it from
 * warning of one.
 */
function quietInputs<Parts extends object>(source: Parts): Parts {
  const quiet: Record<string, unknown> = {};
  for (const [name, Part] of Object.entries(source)) {
    const Component = Part as ComponentType<{ onChange?: () => void }>;
    quiet[name] = INPUT_PART.test(name)
      ? (props: object) => <Component {...props} onChange={noop} />
      : Part;
  }
  return quiet as Parts;
}

/** Which element each part is. */
const parts = quietInputs(
  createParts(fader, {
    control: "div",
    indicator: "div",
    input: "input",
    label: "div",
    mark: "div",
    root: "div",
    thumb: "div",
    track: "div",
    value: "output",
  })
);

type ThumbProps = ComponentProps<typeof parts.Thumb> & {
  getAriaValueText?: (
    formatted: string,
    value: number,
    index: number
  ) => string;
};

const childrenOf = (
  children: ThumbProps["children"],
  state: FaderPublicState
): ReactNode => (typeof children === "function" ? children(state) : children);

/** The thumb, with the native input that carries the fader's name inside it. */
function FaderThumb({
  "aria-label": label,
  children,
  getAriaValueText,
  ...props
}: ThumbProps) {
  return (
    <parts.Thumb {...props}>
      {(state) => (
        <>
          {childrenOf(children, state)}
          <parts.Input aria-label={label} getAriaValueText={getAriaValueText} />
        </>
      )}
    </parts.Thumb>
  );
}

/** The number a typed text means: "-6", "-6 dB" or "12,5". */
const typedNumber = (text: string) => {
  const parsed = Number.parseFloat(text.trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
};

/** The text field of an editable readout: selected on mount, so typing replaces the value. */
function ValueInput({
  finish,
  initial,
  label,
}: {
  finish: (text: string | null) => void;
  initial: string;
  label: string | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const done = useRef<boolean>(false);
  const settle = useCallback(
    (text: string | null) => {
      if (!done.current) {
        done.current = true;
        finish(text);
      }
    },
    [finish]
  );
  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }, []);
  const blur = useCallback(
    (event: FocusEvent<HTMLInputElement>) => settle(event.currentTarget.value),
    [settle]
  );
  const keyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      event.stopPropagation();
      if (event.key === "Enter") {
        event.preventDefault();
        settle(event.currentTarget.value);
      } else if (event.key === "Escape") {
        event.preventDefault();
        settle(null);
      }
    },
    [settle]
  );
  return (
    <input
      aria-label={label}
      defaultValue={initial}
      inputMode="decimal"
      onBlur={blur}
      onKeyDown={keyDown}
      ref={input}
      size={Math.max(initial.length, 3)}
      style={{ font: "inherit", textAlign: "inherit" }}
      type="text"
    />
  );
}

type ValueProps = ComponentProps<typeof parts.Value> & {
  /** Lets you type the value: a double click on the readout, or Enter or F2 while it has focus. */
  editable?: boolean;
};

function Value({ children, editable = false, ...props }: ValueProps) {
  const [editing, setEditing] = useState(false);
  const readout = useRef<HTMLOutputElement | null>(null);
  const finish = useCallback((text: string | null) => {
    setEditing(false);
    readout.current?.focus({ preventScroll: true });
    const typed = text === null ? null : typedNumber(text);
    const input = readout.current
      ?.closest('[data-slot="fader"]')
      ?.querySelector<HTMLInputElement>('input[type="range"]');
    if (typed !== null && input) {
      // The native range input is where the control takes a typed value from.
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )?.set?.call(input, String(typed));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, []);
  const open = () => {
    if (!readout.current?.closest("[data-disabled]")) {
      setEditing(true);
    }
  };
  const handlers = editable
    ? {
        "aria-keyshortcuts": "Enter",
        "data-editing": editing ? "" : undefined,
        // A readout inside a thumb or a control must not also reset or drag it.
        onDoubleClick: (event: MouseEvent<HTMLElement>) => {
          event.stopPropagation();
          open();
        },
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
          if (
            event.target === event.currentTarget &&
            (event.key === "Enter" || event.key === "F2")
          ) {
            event.preventDefault();
            open();
          }
        },
        onPointerDown: (event: PointerEvent<HTMLElement>) =>
          event.stopPropagation(),
        tabIndex: 0,
      }
    : {};
  const label = props["aria-label"];
  const content = useCallback(
    (state: FaderPublicState) => {
      if (editing) {
        return (
          <ValueInput finish={finish} initial={state.formatted} label={label} />
        );
      }
      if (typeof children === "function") {
        return children(state);
      }
      return children ?? state.formatted;
    },
    [children, editing, finish, label]
  );
  return (
    <parts.Value {...props} {...handlers} ref={readout}>
      {content}
    </parts.Value>
  );
}

/** The parts of the fader, in this file only: the styled `Fader` below composes them. */
const FaderPrimitive = {
  Control: parts.Control,
  Indicator: parts.Indicator,
  Label: parts.Label,
  Mark: parts.Mark,
  Root: parts.Root,
  Thumb: FaderThumb,
  Track: parts.Track,
  Value,
};

const sized = (part: keyof typeof faderSizes) =>
  cva(faderParts[part], {
    defaultVariants: { size: "default" },
    variants: { size: faderSizes[part] },
  });

const faderVariants = cva("", {
  defaultVariants: { size: "default" },
  variants: { size: { default: "", lg: "", sm: "" } },
});
const faderTrackVariants = sized("fader-track");
const faderThumbVariants = sized("fader-thumb");
const faderThumbInnerVariants = sized("fader-thumb-inner");
const faderThumbMarkVariants = sized("fader-thumb-mark");

/** A graduation on the fader's scale: a value, or a value and its label. */
export type FaderMark = number | { label?: ReactNode; value: number };

export interface FaderProps
  extends ComponentProps<typeof FaderPrimitive.Root>,
    VariantProps<typeof faderVariants> {
  /** Lets you type the value: a double click on the readout, or Enter while it has focus. */
  editableValue?: boolean;
  /** Prints the value in the readout and in what screen readers announce, e.g. as `"-6 dB"`. Defaults to `format`/`locale`. */
  formatValue?: (value: number) => string;
  /** Graduations drawn beside the track: a ruler for the value. */
  marks?: readonly FaderMark[];
  thumbMarks?: number | false;
  /** When the value shows beside the thumb: while hovered, dragged or focused (`auto`), `always`, or `hidden`. */
  valueLabel?: "always" | "auto" | "hidden";
}

const markValue = (mark: FaderMark) =>
  typeof mark === "number" ? mark : mark.value;
const markLabel = (mark: FaderMark) =>
  typeof mark === "number" ? undefined : mark.label;

/** What the scale holds, for the parts to leave it room: labels, ticks alone, or nothing. */
function scaleOf(marks: readonly FaderMark[] | undefined) {
  if (!marks) {
    return;
  }
  return marks.some((mark) => markLabel(mark) !== undefined)
    ? "labels"
    : "ticks";
}

export function Fader({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
  editableValue = false,
  formatValue,
  marks,
  size,
  orientation = "vertical",
  thumbMarks = 3,
  valueLabel = "auto",
  ...props
}: FaderProps) {
  return (
    <FaderPrimitive.Root
      className={cn(faderParts.fader, className)}
      data-marks={scaleOf(marks)}
      data-readout={valueLabel === "hidden" ? undefined : valueLabel}
      data-size={size ?? "default"}
      orientation={orientation}
      {...props}
    >
      <FaderPrimitive.Control className={faderParts["fader-control"]}>
        <FaderPrimitive.Track
          className={faderTrackVariants({ size })}
          data-slot="fader-track"
        >
          <FaderPrimitive.Indicator className={faderParts["fader-indicator"]} />
        </FaderPrimitive.Track>

        {marks ? (
          <div
            aria-hidden="true"
            className={faderParts["fader-scale"]}
            data-slot="fader-scale"
          >
            {marks.map((mark) => (
              <FaderPrimitive.Mark
                className={faderParts["fader-mark"]}
                key={markValue(mark)}
                value={markValue(mark)}
              >
                <span
                  className={faderParts["fader-mark-tick"]}
                  data-slot="fader-mark-tick"
                />
                {markLabel(mark) === undefined ? null : (
                  <span
                    className={faderParts["fader-mark-label"]}
                    data-slot="fader-mark-label"
                  >
                    {markLabel(mark)}
                  </span>
                )}
              </FaderPrimitive.Mark>
            ))}
          </div>
        ) : null}

        <FaderPrimitive.Thumb
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className={faderThumbVariants({ size })}
          data-slot="fader-thumb"
          getAriaValueText={
            formatValue ? (_formatted, value) => formatValue(value) : undefined
          }
        >
          <div
            className={faderThumbInnerVariants({ size })}
            data-orientation={orientation}
            data-slot="fader-thumb-inner"
          >
            {thumbMarks !== false &&
              Array.from({ length: thumbMarks }, (_, i) => (
                <div
                  className={faderThumbMarkVariants({ size })}
                  data-orientation={orientation}
                  data-slot="fader-thumb-mark"
                  key={String(i)}
                />
              ))}
          </div>
          {valueLabel === "hidden" ? null : (
            <FaderPrimitive.Value
              className={faderParts["fader-value"]}
              data-editable={editableValue ? "" : undefined}
              data-slot="fader-value"
              editable={editableValue}
            >
              {({ formatted, value }) =>
                formatValue ? formatValue(value) : formatted
              }
            </FaderPrimitive.Value>
          )}
        </FaderPrimitive.Thumb>
      </FaderPrimitive.Control>
    </FaderPrimitive.Root>
  );
}
