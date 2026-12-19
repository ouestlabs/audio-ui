import { createParts } from "@ui-sdk/react/primitive";
import {
  type ComponentProps,
  type ComponentType,
  Fragment,
  type ReactNode,
  startTransition,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Note as NoteValue } from "@/primitives/piano-roll";
import { barKey, pianoRoll } from "@/primitives/piano-roll";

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
    "velocity-resize-handle": "button",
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

const sameNotes = (a: readonly NoteValue[], b: readonly NoteValue[]) =>
  a.length === b.length && a.every((note, index) => note === b[index]);

/** How many notes a roll opens with, in the render that draws its keys, its rows and its tools too. */
const FIRST_NOTES = 25;
/** How many notes each render after it adds. */
const NEXT_NOTES = 100;

/**
 * The notes of a roll that opens, a batch a render until all are there: a long
 * part drawn at once holds the page, and what plays with it. Once they are, a
 * note added is drawn at once.
 */
function NotesDrawn({
  children,
  notes: given,
}: NotesProps & { notes: readonly NoteValue[] }) {
  const [count, setCount] = useState(FIRST_NOTES);
  // The same notes as before, in a new list when the box renders again: none is drawn again.
  const [notes, setNotes] = useState(given);
  if (notes !== given && !sameNotes(notes, given)) {
    setNotes(given);
  }
  // Made once for the same notes: a batch more draws none of those before it again.
  const drawn = useMemo(
    () =>
      notes.map((note) => <Fragment key={note.id}>{children(note)}</Fragment>),
    [children, notes]
  );
  const { length } = notes;
  useEffect(() => {
    if (count !== Number.POSITIVE_INFINITY) {
      startTransition(() =>
        setCount(count < length ? count + NEXT_NOTES : Number.POSITIVE_INFINITY)
      );
    }
  }, [count, length]);
  return drawn.slice(0, count);
}

/** The notes, in reading order: a note moved past another keeps its place in the DOM while it is dragged. */
function Notes({ children }: NotesProps) {
  return (
    <parts.Notes>
      {({ notes }: { notes: readonly NoteValue[] }) => (
        <NotesDrawn notes={notes}>{children}</NotesDrawn>
      )}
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

type VelocityProps = Omit<
  ComponentProps<typeof parts.Velocity>,
  "note" | "value"
> &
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
    <parts.Velocity
      {...props}
      level={level}
      note={note.id}
      value={barKey(level, note.id)}
    >
      {children}
      <parts.VelocityInput
        aria-describedby={describedBy}
        aria-label={label}
        aria-labelledby={labelledBy}
        getAriaValueText={getAriaValueText}
        level={level}
        note={note.id}
        value={barKey(level, note.id)}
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

export const PianoRoll = {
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
  VelocityResizeHandle: parts.VelocityResizeHandle,
};
