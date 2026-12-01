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
import {
  type ArcState,
  DEFAULT_ARC_STROKE_WIDTH,
  type KnobPublicState,
  knob,
} from "./core";

/**
 * How each part of the knob is drawn, by its `data-slot`. A part's look follows
 * its attributes, never the knob's props: the React knob applies these classes,
 * and `registry:build` writes them as plain CSS on the parts for every other
 * framework. The root carries `data-size`, `data-marks` (`ticks` or `labels`)
 * and `data-readout` (`auto` or `always`) for the parts to read.
 */
export const knobParts = Object.freeze({
  knob: "rounded-full border border-transparent ring-1 ring-foreground/10 transition-[border-color,box-shadow] duration-150 ease-out focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 hover:ring-2 hover:ring-ring/40 has-[[data-slot=knob-control]:active]:border-ring has-[[data-slot=knob-control]:active]:ring-3 has-[[data-slot=knob-control]:active]:ring-ring motion-reduce:transition-none group/knob relative inline-flex outline-none data-disabled:cursor-not-allowed data-[marks=ticks]:mx-2 data-[marks=ticks]:mt-2 data-[marks=ticks]:not-data-readout:mb-2 data-[marks=labels]:mx-5 data-[marks=labels]:mt-5 data-[marks=labels]:not-data-readout:mb-5 data-readout:mb-8 data-[marks=labels]:data-readout:mb-12",
  "knob-control":
    "bg-[color:var(--audio-socket,var(--secondary))] text-secondary-foreground shadow-xs transition-[color,background-color,box-shadow,border-color,opacity] duration-150 ease-out hover:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_90%,transparent))] active:shadow-[inset_0_-14px_28px_-12px_rgb(0_0_0/0.14)] motion-reduce:transition-none dark:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_60%,transparent))] dark:hover:bg-[color:var(--audio-socket,color-mix(in_oklab,var(--secondary)_70%,transparent))] dark:active:shadow-[inset_0_-14px_28px_-12px_rgb(0_0_0/0.28)] transform-[translateZ(0)] relative isolate flex size-full cursor-grab touch-none select-none outline-none [clip-path:circle(50%_at_50%_50%)] focus-visible:outline-none active:cursor-grabbing data-disabled:pointer-events-none data-disabled:opacity-50 data-[drag-mode=vertical]:cursor-ns-resize data-[drag-mode=vertical]:active:cursor-ns-resize",
  "knob-body":
    "rounded-full bg-[color:var(--audio-cap,var(--card))] text-card-foreground ring-1 ring-foreground/10 transition-transform duration-100 ease-out motion-reduce:transition-none absolute z-0",
  "knob-track":
    "text-[color:var(--audio-accent,var(--primary))] [&_path]:stroke-current pointer-events-none absolute inset-0 z-1 block size-full opacity-22",
  "knob-indicator":
    "text-[color:var(--audio-accent,var(--primary))] [&_path]:stroke-current pointer-events-none absolute inset-0 z-1 block size-full",
  "knob-thumb": "pointer-events-none absolute inset-0 z-2",
  "knob-needle":
    "text-[color:var(--audio-accent,var(--primary))] block size-full",
  "knob-mark-tick":
    "bg-[color:var(--audio-print,color-mix(in_oklab,var(--muted-foreground)_40%,transparent))] transition-colors duration-150 ease-out in-data-[selected]:data-[color]:bg-[color:var(--audio-accent,var(--primary))] motion-reduce:transition-none -top-2.5 absolute left-1/2 h-1.5 w-px -translate-x-1/2",
  "knob-mark-label":
    "text-[10px] leading-none text-[color:var(--audio-print,var(--muted-foreground))] tabular-nums in-data-[selected]:text-[color:var(--audio-readout,var(--foreground))] -top-6 absolute left-1/2 -translate-x-1/2 [rotate:calc(var(--knob-mark-angle)*-1)]",
  // The readout hangs under the dial, below the labels at the ends of the sweep. Shown on demand, it appears while the knob is hovered, turned or focused.
  "knob-value":
    "rounded-[min(var(--radius-sm),6px)] bg-[color:var(--audio-readout,var(--foreground))] px-1.5 py-0.5 font-medium text-[10px] text-[color:var(--audio-readout-ink,var(--background))] tabular-nums leading-none shadow-sm pointer-events-none absolute top-full left-1/2 z-10 mt-1 -translate-x-1/2 whitespace-nowrap in-data-[marks=labels]:mt-6 data-editable:pointer-events-auto data-editable:cursor-text in-data-[readout=auto]:opacity-0 in-data-[readout=auto]:transition-opacity in-data-[readout=auto]:duration-150 in-data-[readout=auto]:ease-out in-data-[readout=auto]:motion-reduce:transition-none group-hover/knob:opacity-100 group-has-focus-visible/knob:opacity-100 group-data-dragging/knob:opacity-100 data-editing:opacity-100",
});

/** The parts whose look changes with the knob's `data-size`, by size. */
export const knobSizes = Object.freeze({
  knob: Object.freeze({
    default: "size-12",
    lg: "size-16",
    sm: "size-11",
    xl: "size-24",
    xs: "size-8",
  }),
  "knob-body": Object.freeze({
    default: "inset-1.5",
    lg: "inset-2",
    sm: "inset-1",
    xl: "inset-2.5",
    xs: "inset-1",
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
  createParts(knob, {
    control: "div",
    indicator: "svg",
    input: "input",
    label: "div",
    mark: "div",
    root: "div",
    thumb: "div",
    track: "svg",
    value: "output",
  })
);

/** An arc in the part's own state, written as its child so the server renders it. */
function arc(strokeWidth: number) {
  return ({ arc: d }: ArcState) =>
    d ? (
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={strokeWidth}
      />
    ) : null;
}

function Track(props: ComponentProps<typeof parts.Track>) {
  return (
    <parts.Track {...props}>
      {arc(props.strokeWidth ?? DEFAULT_ARC_STROKE_WIDTH)}
    </parts.Track>
  );
}

function Indicator(props: ComponentProps<typeof parts.Indicator>) {
  return (
    <parts.Indicator {...props}>
      {arc(props.strokeWidth ?? DEFAULT_ARC_STROKE_WIDTH)}
    </parts.Indicator>
  );
}

type ThumbProps = ComponentProps<typeof parts.Thumb> & {
  getAriaValueText?: (formatted: string, value: number) => string;
};

const childrenOf = (
  children: ThumbProps["children"],
  state: KnobPublicState
): ReactNode => (typeof children === "function" ? children(state) : children);

/** The thumb, with the native input that carries the knob's name inside it. */
function KnobThumb({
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
      ?.closest('[data-slot="knob"]')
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
    (state: KnobPublicState) => {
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

/** The parts of the knob, in this file only: the styled `Knob` below composes them. */
const KnobPrimitive = {
  Control: parts.Control,
  Indicator,
  Label: parts.Label,
  Mark: parts.Mark,
  Root: parts.Root,
  Thumb: KnobThumb,
  Track,
  Value,
};

const knobVariants = cva(knobParts.knob, {
  defaultVariants: { size: "default" },
  variants: { size: knobSizes.knob },
});

const knobBodyVariants = cva(knobParts["knob-body"], {
  defaultVariants: { size: "default" },
  variants: { size: knobSizes["knob-body"] },
});

/** A graduation around the dial: a value, or a value and its label. */
export type KnobMark = number | { label?: ReactNode; value: number };

export type KnobProps = ComponentProps<typeof KnobPrimitive.Root> &
  VariantProps<typeof knobVariants> & {
    /** Prints the value in the readout and in what screen readers announce, e.g. as `"8.7 kHz"`. Defaults to `format`/`locale`. */
    formatValue?: (value: number) => string;
    /** Graduations drawn around the dial, on its scale. */
    marks?: readonly KnobMark[];
    /** Lets you type the value: a double click on the readout, or Enter while it has focus. */
    editableValue?: boolean;
    /** When the value shows under the dial: while hovered, turned or focused (`auto`), `always`, or `hidden`. */
    valueLabel?: "always" | "auto" | "hidden";
  };

const markValue = (mark: KnobMark) =>
  typeof mark === "number" ? mark : mark.value;
const markLabel = (mark: KnobMark) =>
  typeof mark === "number" ? undefined : mark.label;

/** What the scale holds, for the parts to leave it room: labels, ticks alone, or nothing. */
function scaleOf(marks: readonly KnobMark[] | undefined) {
  if (!marks) {
    return;
  }
  return marks.some((mark) => markLabel(mark) !== undefined)
    ? "labels"
    : "ticks";
}

function Knob({
  "aria-describedby": ariaDescribedBy,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
  dragMode,
  editableValue = false,
  formatValue,
  marks,
  size,
  valueLabel = "auto",
  ...props
}: KnobProps) {
  return (
    <KnobPrimitive.Root
      className={cn(knobVariants({ size }), className)}
      data-marks={scaleOf(marks)}
      data-readout={valueLabel === "hidden" ? undefined : valueLabel}
      data-size={size ?? "default"}
      data-slot="knob"
      dragMode={dragMode}
      {...props}
    >
      <KnobPrimitive.Control
        className={knobParts["knob-control"]}
        data-slot="knob-control"
      >
        <div className={knobBodyVariants({ size })} data-slot="knob-body" />
        <KnobPrimitive.Track
          className={knobParts["knob-track"]}
          data-slot="knob-track"
        />
        <KnobPrimitive.Indicator className={knobParts["knob-indicator"]} />
        <KnobPrimitive.Thumb
          aria-describedby={ariaDescribedBy}
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className={knobParts["knob-thumb"]}
          data-slot="knob-thumb"
          getAriaValueText={
            formatValue ? (_formatted, value) => formatValue(value) : undefined
          }
        >
          <svg
            aria-hidden="true"
            className={knobParts["knob-needle"]}
            data-slot="knob-needle"
            viewBox="0 0 48 48"
          >
            <line
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth={2.75}
              x1={24}
              x2={24}
              y1={11.53}
              y2={18.84}
            />
          </svg>
        </KnobPrimitive.Thumb>
      </KnobPrimitive.Control>
      {marks?.map((mark) => (
        <KnobPrimitive.Mark key={markValue(mark)} value={markValue(mark)}>
          <span
            className={knobParts["knob-mark-tick"]}
            data-slot="knob-mark-tick"
          />
          {markLabel(mark) === undefined ? null : (
            <span
              className={knobParts["knob-mark-label"]}
              data-slot="knob-mark-label"
            >
              {markLabel(mark)}
            </span>
          )}
        </KnobPrimitive.Mark>
      ))}
      {valueLabel === "hidden" ? null : (
        <KnobPrimitive.Value
          className={knobParts["knob-value"]}
          data-editable={editableValue ? "" : undefined}
          data-slot="knob-value"
          editable={editableValue}
        >
          {({ formatted, value }) =>
            formatValue ? formatValue(value) : formatted
          }
        </KnobPrimitive.Value>
      )}
    </KnobPrimitive.Root>
  );
}

export { Knob, knobVariants };
