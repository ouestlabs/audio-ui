import { createParts } from "@ui-sdk/react/primitive";
import { cva, type VariantProps } from "class-variance-authority";
import {
  type ComponentProps,
  type ComponentType,
  type CSSProperties,
  createContext,
  Fragment,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PianoPrimitive } from "@/components/audio-ui/piano/react";
import { Timeline as TimelinePrimitive } from "@/components/audio-ui/timeline/react";
import { useTimelineValues } from "@/components/audio-ui/timeline/react/styled";
import { cn } from "@/lib/utils";
import type { NoteLevel, Note as NoteValue } from "../core";
import { pianoRoll } from "../core";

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
  createParts(pianoRoll, {
    grid: "div",
    keys: "div",
    marquee: "div",
    note: "div",
    "note-end": "div",
    "note-start": "div",
    notes: "div",
    root: "div",
    row: "div",
    rows: "div",
    "selection-span": "div",
    "stretch-end": "div",
    "stretch-start": "div",
    velocity: "div",
    "velocity-input": "input",
    "velocity-lane": "div",
    "velocity-resize-handle": "div",
    "velocity-resize-input": "input",
  })
);

type Naming = {
  "aria-describedby"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

type NotesProps = {
  /** Draws one note: a `PianoRoll.Note`. */
  children: (note: NoteValue) => ReactNode;
};

/** The notes, in reading order: a note moved past another keeps its place in the DOM while it is dragged. */
function Notes({ children }: NotesProps) {
  return (
    <parts.Notes>
      {({ notes }: { notes: readonly NoteValue[] }) =>
        notes.map((note) => <Fragment key={note.id}>{children(note)}</Fragment>)
      }
    </parts.Notes>
  );
}

type RowsProps = {
  /** Draws the row of one pitch: a `PianoRoll.Row`. */
  children: (pitch: number) => ReactNode;
};

/** The rows, one for each pitch drawn, highest first. */
function Rows({ children }: RowsProps) {
  return (
    <parts.Rows>
      {({ pitches }: { pitches: readonly number[] }) =>
        pitches.map((pitch) => (
          <Fragment key={pitch}>{children(pitch)}</Fragment>
        ))
      }
    </parts.Rows>
  );
}

type NoteProps = Omit<ComponentProps<typeof parts.Note>, "note"> & {
  /** The note this draws. */
  note: NoteValue;
};

/** One note on the roll: it moves by dragging its body, and the keys, and is a button that selects it. */
function Note({ note, ...props }: NoteProps) {
  return <parts.Note {...props} note={note.id} />;
}

type NoteHandleProps = Omit<ComponentProps<typeof parts.NoteStart>, "note"> & {
  /** The edge of the note this resizes. */
  edge: "end" | "start";
  note: NoteValue;
};

/** Resizes one edge of a note by dragging. */
function NoteHandle({ edge, note, ...props }: NoteHandleProps) {
  const Handle = edge === "start" ? parts.NoteStart : parts.NoteEnd;
  return <Handle {...props} note={note.id} />;
}

type VelocityProps = Omit<ComponentProps<typeof parts.Velocity>, "note"> &
  Naming & {
    children?: ReactNode;
    getAriaValueText?: (velocity: number) => string;
    note: NoteValue;
  };

/** A bar under a note, in a `VelocityLane`: its height is the note's velocity, or its chance, which a drag or the keys set through its native input. */
function Velocity({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  getAriaValueText,
  level,
  note,
  ...props
}: VelocityProps) {
  return (
    <parts.Velocity {...props} level={level} note={note.id}>
      {children}
      <parts.VelocityInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
        level={level}
        note={note.id}
      />
    </parts.Velocity>
  );
}

type StretchHandleProps = Omit<
  ComponentProps<typeof parts.StretchStart>,
  "children"
> & {
  /** The edge of the selection this stretches from. */
  edge: "end" | "start";
};

/** Stretches the selected notes from one edge of their span. Place it inside a `SelectionSpan`. */
function StretchHandle({ edge, ...props }: StretchHandleProps) {
  const Handle = edge === "start" ? parts.StretchStart : parts.StretchEnd;
  return <Handle {...props} />;
}

type VelocityResizeHandleProps = Omit<
  ComponentProps<typeof parts.VelocityResizeHandle>,
  "children"
> &
  Naming & { children?: ReactNode };

/** Sets the lane's height: by dragging, or from the keyboard through its native input. A double-click gives the height up. Place it inside a `VelocityLane`. */
function VelocityResizeHandle({
  "aria-describedby": describedBy,
  "aria-label": label,
  "aria-labelledby": labelledBy,
  children,
  level,
  ...props
}: VelocityResizeHandleProps) {
  return (
    <parts.VelocityResizeHandle {...props} level={level}>
      {children}
      <parts.VelocityResizeInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        level={level}
      />
    </parts.VelocityResizeHandle>
  );
}

const PianoRollPrimitive = {
  Grid: parts.Grid,
  Keys: parts.Keys,
  Marquee: parts.Marquee,
  Note,
  NoteHandle,
  Notes,
  Root: parts.Root,
  Row: parts.Row,
  Rows,
  SelectionSpan: parts.SelectionSpan,
  StretchHandle,
  Velocity,
  VelocityLane: parts.VelocityLane,
  VelocityResizeHandle,
};

export const NOTE_HANDLE =
  "transition-colors hover:bg-foreground/30 motion-reduce:transition-none absolute inset-y-0 w-[min(0.375rem,25%)] cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0";
export const STRETCH_HANDLE =
  "rounded-[min(var(--radius-sm),2px)] opacity-70 transition-opacity hover:opacity-100 motion-reduce:transition-none z-10 w-2 cursor-ew-resize bg-primary data-[edge=end]:translate-x-1/2 data-[edge=start]:-translate-x-1/2";
const SIZED = (part: string) => ({
  [`${part}:where(:not([data-size]),[data-size=default])`]:
    "min-h-[calc(var(--piano-roll-rows)*0.75rem)]",
  [`${part}[data-size=lg]`]: "min-h-[calc(var(--piano-roll-rows)*1rem)]",
  [`${part}[data-size=sm]`]: "min-h-[calc(var(--piano-roll-rows)*0.5rem)]",
});

/**
 * How each part of the piano roll is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the props: the React roll applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework, where the parts are composed as here and laid out by
 * their author. The keys and the grid carry `data-size`; a key's label,
 * `data-octave` on a C, which names its octave.
 */
export const pianoRollParts = Object.freeze({
  "piano-roll":
    "rounded-xl border bg-background group/piano-roll flex min-h-0 w-full min-w-0 flex-col overflow-hidden [--piano-roll-keys-width:3.5rem] data-disabled:opacity-50",
  "piano-roll-keys": "bg-background flex-1 touch-none select-none",
  ...SIZED("piano-roll-keys"),
  "piano-roll-keys piano-key":
    "border-border/60 border-b bg-background text-muted-foreground transition-colors duration-100 ease-out last:border-b-0 hover:bg-muted focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none data-[color=black]:bg-foreground/85 data-[color=black]:text-background data-[color=black]:not-data-[selected]:hover:bg-foreground/70 data-[selected]:data-[color]:bg-primary data-[selected]:data-[color]:text-primary-foreground inset-x-0 flex cursor-pointer items-center justify-end pe-1.5 text-[10px] outline-none",
  // Only C names its row, where octaves are counted from; folded, every row does.
  "piano-roll-keys piano-label": "hidden group-data-folded/piano-roll:inline",
  "piano-roll-keys piano-label[data-octave]": "inline",
  "piano-roll-grid":
    "focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 flex-1 touch-none select-none outline-none data-[mode=draw]:cursor-cell",
  ...SIZED("piano-roll-grid"),
  "piano-roll-row":
    "last:border-b-0! data-[color=black]:bg-foreground/13 data-folded:border-t data-folded:border-foreground/25 data-octave:border-b data-octave:border-foreground/25 data-selected:bg-primary/10 data-out-of-scale:bg-foreground/13 data-in-scale:data-[color=black]:bg-transparent data-scale-root:bg-linear-to-r data-scale-root:from-primary/8 data-scale-root:to-primary/8 data-scale-root:shadow-[inset_3px_0_0_var(--primary)] data-in-scale:data-scale-root:border-t data-in-scale:data-scale-root:border-primary/60",
  "piano-roll-note":
    "rounded-[min(var(--radius-sm),3px)] transition-[border-color,background-color] duration-100 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none motion-reduce:transition-none cursor-grab touch-none select-none border border-primary bg-[color-mix(in_oklab,var(--primary)_calc(30%_+_var(--piano-roll-velocity)_*_60%),transparent)] opacity-[calc(0.4+var(--piano-roll-chance)*0.6)] outline-none active:cursor-grabbing data-muted:border-muted-foreground data-muted:bg-muted data-[selected]:border-foreground data-[selected]:bg-primary data-[selected]:ring-1 data-[selected]:ring-foreground data-muted:data-[selected]:bg-muted-foreground/40",
  "piano-roll-note-start": NOTE_HANDLE,
  "piano-roll-note-end": NOTE_HANDLE,
  "piano-roll-marquee": "border border-primary bg-primary/15 z-10",
  "piano-roll-selection-span": "bg-primary/10",
  "piano-roll-velocity-resize-handle":
    "absolute inset-x-0 -top-1 z-10 h-2 cursor-ns-resize outline-none transition-colors hover:bg-primary/30 focus-within:bg-ring/50 data-resizing:bg-primary/30",
  "piano-roll-velocity-lane":
    "bg-background touch-none select-none data-[mode=draw]:cursor-crosshair",
  "piano-roll-velocity":
    "rounded-t-[min(var(--radius-sm),2px)] bg-primary opacity-60 transition-opacity duration-150 ease-out hover:opacity-100 has-focus-visible:opacity-100 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-[selected]:opacity-100 group-data-has-selection/piano-roll:not-data-selected:opacity-25 data-muted:bg-muted-foreground motion-reduce:transition-none w-1.5 cursor-ns-resize after:absolute after:-inset-x-1 after:inset-y-0 group-data-[mode=draw]/piano-roll:cursor-crosshair",
  "piano-roll-stretch-start": STRETCH_HANDLE,
  "piano-roll-stretch-end": STRETCH_HANDLE,
});
const pianoRollVariants = cva("", {
  defaultVariants: {
    size: "default",
  },
  variants: {
    size: {
      default: "min-h-[calc(var(--piano-roll-rows)*0.75rem)]",
      lg: "min-h-[calc(var(--piano-roll-rows)*1rem)]",
      sm: "min-h-[calc(var(--piano-roll-rows)*0.5rem)]",
    },
  },
});

/**
 * The velocities the scale beside the velocity lane labels, in MIDI's 1…127:
 * every 16 when the lane is tall enough, else every 32 or 64, and only the
 * ends when it is short. Labels stay about 13px apart, so they never touch.
 */
function velocityMarks(height: number): number[] {
  const step = [16, 32, 64].find((every) => (height * every) / 127 >= 13);
  if (!step) {
    return [127, 1];
  }
  const marks = [127];
  for (let mark = Math.floor(126 / step) * step; mark >= step; mark -= step) {
    marks.push(mark);
  }
  marks.push(1);
  return marks;
}
/** The chances the scale labels, in percent: every 25 when the lane is tall enough, else every 50, else the ends. */
function chanceMarks(height: number): number[] {
  const step = [25, 50].find((every) => (height * every) / 100 >= 13);
  return step
    ? Array.from({ length: 100 / step + 1 }, (_, index) => 100 - index * step)
    : [100, 0];
}

/** A velocity bar's deviation, from its top: up past it when positive, down into it when negative, as a share of the lane. */
const DEVIATION_BAND = {
  bottom:
    "calc(100% + min(var(--piano-roll-deviation), 0) / max(var(--piano-roll-velocity), 0.01) * 100%)",
  height:
    "calc(max(var(--piano-roll-deviation), -1 * var(--piano-roll-deviation)) / max(var(--piano-roll-velocity), 0.01) * 100%)",
} as const;

/** How tall the velocity lane can be dragged, in px, and how far an arrow key moves it. */
const VELOCITY_HEIGHT = { default: 56, keyStep: 8, max: 240, min: 32 };

/**
 * The tallest the lane can get: half the room it shares with the notes in the
 * viewport, below a strip stuck to the top, so the notes keep the other half.
 */
function tallestLane(element: HTMLElement): number {
  const strip = element.closest<HTMLElement>('[data-slot="piano-roll-strip"]');
  const viewport = element.closest<HTMLElement>(
    '[data-slot="timeline-viewport"]'
  );
  if (!(strip && viewport)) {
    return VELOCITY_HEIGHT.max;
  }
  const first = viewport.querySelector<HTMLElement>(
    '[data-slot="piano-roll-strip"]'
  );
  const above =
    first && first !== strip && getComputedStyle(first).position === "sticky"
      ? first.offsetHeight
      : 0;
  return Math.max(
    VELOCITY_HEIGHT.min,
    Math.min(VELOCITY_HEIGHT.max, (viewport.clientHeight - above) / 2)
  );
}

/** The heights of the velocity lanes the roll holds, and the tallest each can be. */
const LaneHeights = createContext<{
  heights: Partial<Record<NoteLevel, number>>;
  tallest: Partial<Record<NoteLevel, number>>;
}>({ heights: {}, tallest: {} });

type PianoRollProps = Omit<
  ComponentProps<typeof PianoRollPrimitive.Root>,
  "className"
> & {
  className?: string;
};

/**
 * The editor's frame. What it holds lines up on two columns: the keys' on
 * the left, the timeline's beside it. Give it a height; its viewport takes
 * what is left. Sits inside a `Timeline`.
 */
function PianoRoll({
  className,
  onLaneHeightChange,
  style,
  ...props
}: PianoRollProps) {
  // The duration, the grid, the zoom and the position of the timeline it sits in, which it was given both.
  const timeline = useTimelineValues();
  const [heights, setHeights] = useState<Partial<Record<NoteLevel, number>>>(
    {}
  );
  const [tallest, setTallest] = useState<Partial<Record<NoteLevel, number>>>(
    {}
  );
  const handleLaneHeightChange = useCallback<
    NonNullable<PianoRollProps["onLaneHeightChange"]>
  >(
    (height, details) => {
      onLaneHeightChange?.(height, details);
      if (details.canceled) {
        return;
      }
      const target = details.event?.target;
      const max =
        target instanceof HTMLElement
          ? tallestLane(target)
          : VELOCITY_HEIGHT.max;
      setTallest((held) => ({ ...held, [details.level]: max }));
      setHeights((held) => ({
        ...held,
        [details.level]: Math.round(
          Math.min(max, height ?? VELOCITY_HEIGHT.default)
        ),
      }));
    },
    [onLaneHeightChange]
  );
  const lanes = useMemo(() => ({ heights, tallest }), [heights, tallest]);
  return (
    <LaneHeights value={lanes}>
      <PianoRollPrimitive.Root
        className={cn(pianoRollParts["piano-roll"], className)}
        data-slot="piano-roll"
        {...timeline}
        onLaneHeightChange={handleLaneHeightChange}
        {...props}
        // A copy: the part merges its own style into the one it is given, which a frozen object does not take.
        style={style && { ...style }}
      />
    </LaneHeights>
  );
}

/** Scrolls the roll both ways, without scrollbars: put a `TimelineNavigator` above it to scroll and zoom across. */
function PianoRollViewport({
  children,
  className,
  ...props
}: Omit<ComponentProps<typeof TimelinePrimitive.Viewport>, "children"> & {
  children?: ReactNode;
}) {
  return (
    <TimelinePrimitive.Viewport
      className={cn(
        "relative flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden",
        className
      )}
      {...props}
    >
      {/* As wide as the lanes, so the sticky keys stay put however far it scrolls. */}
      <div className="flex min-h-full w-max min-w-full shrink-0 grow flex-col">
        {children}
      </div>
    </TimelinePrimitive.Viewport>
  );
}

type PianoRollStripProps = ComponentProps<"div"> & {
  /** What sits in the keys' column, stuck to the left edge as the roll scrolls. */
  lead?: ReactNode;
  /** Keeps the strip at the top or the bottom of the viewport. */
  sticky?: "bottom" | "top";
};

/** A row of the editor: `lead` in the keys' column, the lanes in `children` beside it. */
function PianoRollStrip({
  children,
  className,
  lead,
  sticky,
  ...props
}: PianoRollStripProps) {
  return (
    <div
      className={cn(
        "flex min-w-full",
        sticky === "top" && "sticky top-0 z-30",
        sticky === "bottom" && "sticky bottom-0 z-30 mt-auto",
        className
      )}
      data-slot="piano-roll-strip"
      {...props}
    >
      <div className="sticky left-0 z-20 flex w-(--piano-roll-keys-width) shrink-0 flex-col border-e bg-background">
        {lead}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

type PianoRollKeysProps = Omit<
  ComponentProps<typeof PianoRollPrimitive.Keys>,
  "children" | "className"
> &
  VariantProps<typeof pianoRollVariants> & {
    className?: string;
    /** A name for some keys, by pitch, written on them in place of the note's: a drum rack's pads, say. */
    names?: Readonly<Record<number, string>>;
  };

/** The keyboard down the side, one key per row: press one to hear it, Shift selects its row. */
function PianoRollKeys({
  className,
  names,
  size,
  ...props
}: PianoRollKeysProps) {
  return (
    <PianoRollPrimitive.Keys
      className={cn(
        pianoRollParts["piano-roll-keys"],
        pianoRollVariants({ size }),
        className
      )}
      data-size={size ?? "default"}
      data-slot="piano-roll-keys"
      {...props}
    >
      {({ active, keyOff, keyOn, pitches }) => (
        <PianoPrimitive.Root
          activeNotes={active}
          aria-label={props["aria-label"] ?? "Keys"}
          layout="even"
          onNoteOff={keyOff}
          onNoteOn={keyOn}
          orientation="vertical"
          pitches={pitches}
        >
          {({ pitches: rows }) =>
            rows.map((pitch) => (
              <PianoPrimitive.Key
                className={pianoRollParts["piano-roll-keys piano-key"]}
                key={pitch}
                pitch={pitch}
              >
                {/* A key with a name of its own, such as a drum rack's pad, says it; else only C, where octaves are counted from, and folded, every row names itself. */}
                {names?.[pitch] === undefined ? (
                  <PianoPrimitive.Label
                    className={
                      pitch % 12 === 0
                        ? pianoRollParts[
                            "piano-roll-keys piano-label[data-octave]"
                          ]
                        : pianoRollParts["piano-roll-keys piano-label"]
                    }
                    data-octave={pitch % 12 === 0 ? "" : undefined}
                    pitch={pitch}
                  />
                ) : (
                  <span className="truncate">{names[pitch]}</span>
                )}
              </PianoPrimitive.Key>
            ))
          }
        </PianoPrimitive.Root>
      )}
    </PianoRollPrimitive.Keys>
  );
}

type PianoRollGridProps = Omit<
  ComponentProps<typeof PianoRollPrimitive.Grid>,
  "children" | "className" | "style"
> &
  VariantProps<typeof pianoRollVariants> & {
    children?: ReactNode;
    /** A firmer line every `accentStep` units, such as each beat. */
    accentStep?: number;
    className?: string;
    /** Distance between grid lines, in the timeline's units. Leave it out for no lines. */
    gridStep?: number;
    style?: CSSProperties;
  };

/** Lines every `gridStep` units, firmer every `accentStep`, sized from the grid's own unit so they follow the zoom. */
function gridLines(
  gridStep: number | undefined,
  accentStep: number | undefined
): CSSProperties | undefined {
  const layers = [
    { color: "var(--timeline-grid-accent-color)", step: accentStep },
    { color: "var(--timeline-grid-color)", step: gridStep },
  ].filter(({ step }) => step !== undefined && step > 0);
  if (layers.length === 0) {
    return;
  }
  return {
    backgroundImage: layers
      .map(
        ({ color }) =>
          `repeating-linear-gradient(to right, ${color} 0 1px, transparent 1px 100%)`
      )
      .join(", "),
    backgroundSize: layers
      .map(({ step }) => `calc(var(--timeline-unit) * ${step}) 100%`)
      .join(", "),
  };
}

/** The notes, on their rows. Anything placed on the timeline, such as a `TimelinePlayhead`, goes in `children`. */
function PianoRollGrid({
  accentStep,
  children,
  className,
  gridStep,
  size,
  style,
  ...props
}: PianoRollGridProps) {
  return (
    <PianoRollPrimitive.Grid
      className={cn(
        pianoRollParts["piano-roll-grid"],
        pianoRollVariants({ size }),
        className
      )}
      data-size={size ?? "default"}
      data-slot="piano-roll-grid"
      style={{ ...gridLines(gridStep, accentStep), ...style }}
      {...props}
    >
      <PianoRollPrimitive.Rows>
        {(pitch) => (
          <PianoRollPrimitive.Row
            className={pianoRollParts["piano-roll-row"]}
            key={pitch}
            pitch={pitch}
          />
        )}
      </PianoRollPrimitive.Rows>
      <PianoRollSelectionSpan />
      <PianoRollPrimitive.Notes>
        {(note) => (
          <PianoRollPrimitive.Note
            className={pianoRollParts["piano-roll-note"]}
            key={note.id}
            note={note}
          >
            <PianoRollPrimitive.NoteHandle
              className={NOTE_HANDLE}
              edge="start"
              note={note}
            />
            <PianoRollPrimitive.NoteHandle
              className={NOTE_HANDLE}
              edge="end"
              note={note}
            />
          </PianoRollPrimitive.Note>
        )}
      </PianoRollPrimitive.Notes>
      <PianoRollPrimitive.Marquee
        className={pianoRollParts["piano-roll-marquee"]}
      />
      {children}
    </PianoRollPrimitive.Grid>
  );
}

type PianoRollVelocityProps = Omit<
  ComponentProps<typeof PianoRollPrimitive.VelocityLane>,
  "children" | "className" | "style"
> & {
  children?: ReactNode;
  /** A firmer line every `accentStep` units, as on the grid above. */
  accentStep?: number;
  className?: string;
  /** Distance between lines, in the timeline's units: give it the grid's, so each bar lines up with its note. */
  gridStep?: number;
  style?: CSSProperties;
};

/**
 * Each note's velocity as a bar: drag one up or down, or use the arrow keys.
 * Its top edge drags the lane taller or shorter, as do Up and Down on it.
 */
function PianoRollVelocity({
  accentStep,
  children,
  className,
  gridStep,
  level = "velocity",
  style,
  ...props
}: PianoRollVelocityProps) {
  const { heights, tallest } = use(LaneHeights);
  return (
    <PianoRollPrimitive.VelocityLane
      aria-label={level === "chance" ? "Chance" : "Velocity"}
      className={cn(pianoRollParts["piano-roll-velocity-lane"], className)}
      data-slot="piano-roll-velocity-lane"
      height={heights[level] ?? VELOCITY_HEIGHT.default}
      largeStep={VELOCITY_HEIGHT.keyStep * 4}
      level={level}
      maxHeight={Math.round(tallest[level] ?? VELOCITY_HEIGHT.max)}
      minHeight={VELOCITY_HEIGHT.min}
      step={VELOCITY_HEIGHT.keyStep}
      style={{ ...gridLines(gridStep, accentStep), ...style }}
      {...props}
    >
      <PianoRollPrimitive.VelocityResizeHandle
        aria-label={
          level === "chance" ? "Chance lane height" : "Velocity lane height"
        }
        className={pianoRollParts["piano-roll-velocity-resize-handle"]}
        level={level}
      />
      <PianoRollSelectionSpan />
      <PianoRollPrimitive.Notes>
        {(note) => (
          <PianoRollPrimitive.Velocity
            className={pianoRollParts["piano-roll-velocity"]}
            key={note.id}
            level={level}
            note={note}
          >
            {/* How far the velocity may stray each time it plays, above the bar or into it. */}
            {level === "velocity" ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bg-primary/40"
                style={DEVIATION_BAND}
              />
            ) : null}
          </PianoRollPrimitive.Velocity>
        )}
      </PianoRollPrimitive.Notes>
      {children}
    </PianoRollPrimitive.VelocityLane>
  );
}

/** One edge of the selection's span, for a `PianoRollSelectionSpan`: drag it to stretch the selected notes in time from the other edge. */
function PianoRollStretchHandle({
  className,
  ...props
}: Omit<
  ComponentProps<typeof PianoRollPrimitive.StretchHandle>,
  "className"
> & {
  className?: string;
}) {
  return (
    <PianoRollPrimitive.StretchHandle
      className={cn(STRETCH_HANDLE, className)}
      {...props}
    />
  );
}

/** The time the selected notes cover, shaded down the grid, the velocity lane, or a ruler it is put in. */
function PianoRollSelectionSpan({
  className,
  ...props
}: Omit<
  ComponentProps<typeof PianoRollPrimitive.SelectionSpan>,
  "className"
> & {
  className?: string;
}) {
  return (
    <PianoRollPrimitive.SelectionSpan
      className={cn(pianoRollParts["piano-roll-selection-span"], className)}
      {...props}
    />
  );
}

/** The scale beside the velocity lane, for the `lead` of its strip: it labels more values as the lane grows taller, velocities from 1 to 127 or with `level="chance"` chances in percent. */
function PianoRollVelocityScale({
  className,
  level = "velocity",
  ...props
}: ComponentProps<"div"> & {
  level?: ComponentProps<typeof PianoRollPrimitive.VelocityLane>["level"];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    // Measured on the next frame, outside the layout pass that resized it.
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        setHeight(entry?.contentRect.height ?? 0)
      );
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative my-1.5 flex-1 text-[10px] text-muted-foreground tabular-nums leading-none",
        className
      )}
      data-slot="piano-roll-velocity-scale"
      ref={ref}
      {...props}
    >
      {(level === "chance" ? chanceMarks(height) : velocityMarks(height)).map(
        (mark) => (
          <span
            className="absolute end-1.5 flex translate-y-1/2 items-center gap-1"
            key={mark}
            style={{
              bottom: `${level === "chance" ? mark : (mark / 127) * 100}%`,
            }}
          >
            {level === "chance" ? `${mark}%` : String(mark)}
            <span className="h-px w-1 bg-muted-foreground" />
          </span>
        )
      )}
    </div>
  );
}

export {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollSelectionSpan,
  PianoRollStretchHandle,
  PianoRollStrip,
  PianoRollVelocity,
  PianoRollVelocityScale,
  PianoRollViewport,
};
