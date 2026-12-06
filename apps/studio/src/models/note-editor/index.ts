import { createTimeAxis, type TimeAxis } from "@/models/axis";
import { createGrid, type GridModel } from "@/models/grid";
import { createPitchAxis, type PitchAxis } from "@/models/plane";
import type { NoteEvent } from "@/models/recording";
import type { Sequence } from "@/models/sequence";
import type { Places } from "@/models/time";
import { createView, selectionOf, type View } from "@/models/view";
import { createNoteCommands, type NoteCommands } from "./commands";
import { createNoteTools, type NoteTools } from "./tools";

export { createNoteCommands, type NoteCommands } from "./commands";
export {
  createNoteTools,
  NOTE_LANES,
  type NoteLane,
  type NoteMode,
  type NoteTools,
  type NoteToolsState,
  type RollTools,
  SCALE_NAMES,
  SCALE_ROOTS,
  scaleNameOf,
} from "./tools";

/** The pitches a roll's rows take unless told: a piano's keys. */
const PIANO = { max: 108, min: 21 };
/** px a roll's keys take beside its notes: their 3.5rem. */
const KEYS_WIDTH = 56;

/**
 * What edits a sequence of notes in a piano roll, with no framework and no
 * DOM, the same wherever the roll is: the arrangement's clip view, a melody
 * on its own. A piano roll in every view, its bar and its menu are drawn from
 * it, and an agent reads and drives each of its parts.
 */
export interface NoteEditor {
  /**
   * Sounds a pitch through what plays it, as a key or a note pressed, drawn
   * or moved on a roll does, while its tools preview; `velocity` 0 lets it go.
   * A pitch sounding is let go once its tools stop previewing.
   */
  audition: (pitch: number, velocity: number) => void;
  /** The commands of its notes, its Notes menu's in every view: quantize, legato, reverse, split, chop, fit to the scale, the time deleted or repeated, find… each one step. */
  readonly commands: NoteCommands;
  /** Stops following its tools. */
  destroy: () => void;
  /** The notes it edits: what a piano roll draws and changes. */
  readonly notes: Sequence;
  /**
   * How the notes spread across a roll's width: the zoom, from their whole
   * length fitting beside the keys, and the grid that follows it. The roll
   * measures it and zooms it, in every view.
   */
  readonly notesAxis: TimeAxis;
  /** The grid over `notesAxis`, as a person and an agent set it: following the zoom or fixed, in triplets, on or off. */
  readonly notesGrid: GridModel;
  /** How tall a roll's rows are: Alt and the wheel zoom them. */
  readonly notesRows: PitchAxis;
  /**
   * What a roll shows of the notes, in bars: an agent reads it and zooms it,
   * a person on the roll, which reports it back (`asked`, `report`).
   */
  readonly notesView: View;
  /** Lets every pitch sounding go, so none rings on. */
  silence: () => void;
  /** The pitches a roll sounds now, through `audition`, which its tools read by name. */
  sounding: () => readonly number[];
  /** The tools of its notes: draw or select, the rows folded, the scale lit, the lanes shown, the preview. */
  readonly tools: NoteTools;
}

/**
 * The parts that edit `notes` in a piano roll, named after its label (the
 * notes `"Melody"` give `"Melody tools"`, `"Melody grid"`, `"Melody
 * commands"`, `"Melody view"`): the axis and the rows a roll spreads them
 * over, the grid, the tools, the view and the commands, each an agent's too,
 * and the audition of a pitch through `play`.
 */
export function createNoteEditor(options: {
  /** Whether a pitch may sound now, besides the preview: the clip view's while it shows a clip. @default always */
  audible?: () => boolean;
  /** Where a legato's last notes reach. @default the notes' length */
  end?: () => number;
  /** What its parts' ids start with. */
  id: string;
  /** px a roll's keys take beside the notes, which fit the rest of its width. @default 56 */
  keysWidth?: number;
  /** How long the notes are now, in beats: what a roll spans. */
  length: () => number;
  notes: Sequence;
  /** What names a place in bars, for an agent. */
  places: Places;
  /** Plays a pitch, or lets it go: what a roll auditions sounds through it. */
  play?: (event: NoteEvent) => void;
  /** Where a split cuts with no place asked, in beats. @default 0 */
  position?: () => number;
  /** The pitches its rows take. @default a piano's keys */
  range?: { max: number; min: number };
  /** Why its notes take no edit now, or nothing when they do: nothing sounds then either. */
  refusal?: () => string | undefined;
}): NoteEditor {
  const { id, length, notes, places } = options;
  const { label } = notes.spec;
  const refusal = () => options.refusal?.();

  /** The pitches a roll sounds now. */
  const held = new Set<number>();
  const letGo = (pitch: number) => {
    held.delete(pitch);
    options.play?.({ on: false, pitch, velocity: 0 });
  };
  const silence = () => {
    for (const pitch of [...held]) {
      letGo(pitch);
    }
  };

  const notesAxis = createTimeAxis({
    duration: length(),
    header: options.keysWidth ?? KEYS_WIDTH,
  });
  const notesGrid = createGrid(notesAxis, {
    id: `${id}-notes-grid`,
    label: `${label} grid`,
  });
  const notesRows = createPitchAxis(options.range ?? PIANO);
  const tools = createNoteTools({
    id: `${id}-tools`,
    label: `${label} tools`,
    sounding: () => [...held],
  });
  const notesView = createView({
    duration: length(),
    id: `${id}-notes-view`,
    label: `${label} view`,
    look: false,
    places,
    selection: () => selectionOf(notes),
  });
  const commands = createNoteCommands({
    axis: notesAxis,
    end: options.end ?? length,
    grid: notesGrid,
    id: `${id}-commands`,
    label: `${label} commands`,
    notes,
    places,
    position: options.position ?? (() => 0),
    refusal,
    tools,
  });

  const audition: NoteEditor["audition"] = (pitch, velocity) => {
    if (held.has(pitch)) {
      letGo(pitch);
    }
    if (
      velocity <= 0 ||
      !tools.get().preview ||
      !(options.audible?.() ?? true) ||
      refusal()
    ) {
      return;
    }
    held.add(pitch);
    options.play?.({ on: true, pitch, velocity });
  };

  // Previewing no more, what sounds is let go.
  const stop = tools.subscribe(() => {
    if (!tools.get().preview) {
      silence();
    }
  });

  return {
    audition,
    commands,
    destroy: () => {
      silence();
      stop();
    },
    notes,
    notesAxis,
    notesGrid,
    notesRows,
    notesView,
    silence,
    sounding: () => [...held],
    tools,
  };
}
