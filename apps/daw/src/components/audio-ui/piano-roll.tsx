import { cva, type VariantProps } from "class-variance-authority";
import {
  type ComponentProps,
  type CSSProperties,
  memo,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Piano as PianoPrimitive } from "@/components/audio-ui/piano/react";
import {
  type Note,
  type NoteLevel,
  scaleMarks,
} from "@/components/audio-ui/piano-roll/core";
import { PianoRoll as PianoRollPrimitive } from "@/components/audio-ui/piano-roll/react";
import {
  NOTE_HANDLE,
  pianoRollParts,
  STRETCH_HANDLE,
} from "@/components/audio-ui/piano-roll-parts";
import { useTimelineOptions } from "@/components/audio-ui/timeline";
import { Timeline as TimelinePrimitive } from "@/components/audio-ui/timeline/react";
import { cn } from "@/lib/utils";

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

/** A velocity bar's deviation, from its top: up past it when positive, down into it when negative, as a share of the lane. */
const DEVIATION_BAND = {
  bottom:
    "calc(100% + min(var(--piano-roll-deviation), 0) / max(var(--piano-roll-velocity), 0.01) * 100%)",
  height:
    "calc(max(var(--piano-roll-deviation), -1 * var(--piano-roll-deviation)) / max(var(--piano-roll-velocity), 0.01) * 100%)",
} as const;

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
function PianoRoll({ className, style, ...props }: PianoRollProps) {
  // The duration, the grid and the position of the timeline it sits in, which it was given both, and its zoom as the source that holds it: a zoom renders no row.
  const timeline = useTimelineOptions();
  return (
    <PianoRollPrimitive.Root
      className={cn(pianoRollParts["piano-roll"], className)}
      data-slot="piano-roll"
      {...timeline}
      {...props}
      // A copy: the part merges its own style into the one it is given, which a frozen object does not take.
      style={style && { ...style }}
    />
  );
}

/** Scrolls the roll both ways, without scrollbars: put a `TimelineScrollbar` under it to scroll across. */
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
        "relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain scrollbar-none [&::-webkit-scrollbar]:hidden",
        className
      )}
      data-slot="piano-roll-viewport"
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

/** The lanes under the grid, stuck to the bottom of the viewport as the rows scroll: a `PianoRollStrip` in it for each, such as the velocities and the chances. */
function PianoRollLanes({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-30 mt-auto flex min-w-full flex-col",
        className
      )}
      data-slot="piano-roll-lanes"
      {...props}
    />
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

/** Draws the keys: see `PianoRollKeys`. */
function PianoRollKeysOf({
  className,
  names,
  size,
  ...props
}: PianoRollKeysProps) {
  return (
    <PianoRollPrimitive.Keys
      aria-label="Keys"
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

/** The keyboard down the side, one key per row: press one to hear it, Shift selects its row. It follows the roll alone: a render of the editor around it, as the zoom changes its grid's lines, draws no key again. */
const PianoRollKeys = memo(PianoRollKeysOf);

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

/** The grid's rows, which follow the roll alone: lines that change with the zoom draw none of them again. */
const GridRows = memo(() => (
  <PianoRollPrimitive.Rows>
    {(pitch) => (
      <PianoRollPrimitive.Row
        className={pianoRollParts["piano-roll-row"]}
        key={pitch}
        pitch={pitch}
      />
    )}
  </PianoRollPrimitive.Rows>
));

/** Draws a note of the grid, with its handles. */
const drawNote = (note: Note) => (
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
);

type LinesProps = {
  accentStep: number | undefined;
  gridStep: number | undefined;
};

/** The grid's notes, which follow the roll alone: lines that change with the zoom draw none of them again. */
const GridNotes = memo(() => (
  <PianoRollPrimitive.Notes>{drawNote}</PianoRollPrimitive.Notes>
));

/**
 * A lane's lines, under its rows, on a layer the lane stretches through a zoom
 * as it does its notes: on the lane, they would be painted again at each step.
 */
const Lines = memo(({ accentStep, gridStep }: LinesProps) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 -z-10 origin-top-left"
    data-lane-stretch=""
    style={gridLines(gridStep, accentStep)}
  />
));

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
      style={style}
      {...props}
    >
      <Lines accentStep={accentStep} gridStep={gridStep} />
      <GridRows />
      <PianoRollSelectionSpan />
      <GridNotes />
      <PianoRollPrimitive.Marquee
        className={pianoRollParts["piano-roll-marquee"]}
      />
      {children}
    </PianoRollPrimitive.Grid>
  );
}

/** Draws a bar of a lane, by the level it shows. */
const barOf = (level: NoteLevel) => (note: Note) => (
  <PianoRollPrimitive.Velocity
    className={pianoRollParts["piano-roll-velocity"]}
    key={note.id}
    level={level}
    note={note}
  >
    {/* How far the velocity may stray each time it plays, above the bar or into it. */}
    {level === "velocity" && note.deviation ? (
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bg-primary/40"
        style={DEVIATION_BAND}
      />
    ) : null}
  </PianoRollPrimitive.Velocity>
);

const DRAW_BAR = { chance: barOf("chance"), velocity: barOf("velocity") };

/** A lane's bars, which follow the roll alone, as the grid's notes do. */
const VelocityBars = memo(({ level }: { level: NoteLevel }) => (
  <PianoRollPrimitive.Notes>{DRAW_BAR[level]}</PianoRollPrimitive.Notes>
));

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
  return (
    <PianoRollPrimitive.VelocityLane
      aria-label={level === "chance" ? "Chance" : "Velocity"}
      className={cn(pianoRollParts["piano-roll-velocity-lane"], className)}
      data-slot="piano-roll-velocity-lane"
      level={level}
      style={style}
      {...props}
    >
      <Lines accentStep={accentStep} gridStep={gridStep} />
      <PianoRollPrimitive.VelocityResizeHandle
        aria-label={
          level === "chance" ? "Resize chance lane" : "Resize velocity lane"
        }
        className={pianoRollParts["piano-roll-velocity-resize-handle"]}
        level={level}
      />
      <PianoRollSelectionSpan />
      <VelocityBars level={level} />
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
      className={cn(pianoRollParts["piano-roll-velocity-scale"], className)}
      data-slot="piano-roll-velocity-scale"
      ref={ref}
      {...props}
    >
      {scaleMarks(level, height).map((mark) => (
        <span
          className={pianoRollParts["piano-roll-velocity-scale-mark"]}
          data-slot="piano-roll-velocity-scale-mark"
          key={mark.label}
          style={{ bottom: `${mark.at}%` }}
        >
          {mark.label}
          <span
            className={pianoRollParts["piano-roll-velocity-scale-tick"]}
            data-slot="piano-roll-velocity-scale-tick"
          />
        </span>
      ))}
    </div>
  );
}

export {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollLanes,
  PianoRollSelectionSpan,
  PianoRollStretchHandle,
  PianoRollStrip,
  PianoRollVelocity,
  PianoRollVelocityScale,
  PianoRollViewport,
};
