import { noteName } from "@/lib/engine/pitch";
import { DEFAULT_TEMPO } from "@/lib/engine/time";
import { createTimeAxis, type TimeAxis } from "@/models/axis";
import { dragStep } from "@/models/gesture";
import { createGrid, type GridModel } from "@/models/grid";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";
import { createPitchAxis, type PitchAxis } from "@/models/plane";
import type { NoteEvent } from "@/models/recording";
import { createSequence, type Item, type Sequence } from "@/models/sequence";
import {
  lengthOf,
  type MidiSource,
  type Sources,
  sourceIdOf,
  sourcePlaceIn,
} from "@/models/sources";
import { type Places, placesOf } from "@/models/time";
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

/** Whether the clip view is shown, and the clip it shows: `null` for none. */
export interface ClipViewState {
  clip: string | null;
  open: boolean;
}

export interface ClipView {
  readonly agent: AgentFace;
  /**
   * Sounds a pitch through the instrument of the clip's track, as a key or a
   * note pressed, drawn or moved on a roll does, while its tools preview;
   * `velocity` 0 lets it go. A pitch sounding is let go when the clip view
   * closes, shows another clip, or stops previewing.
   */
  audition: (pitch: number, velocity: number) => void;
  /** Hides it: the clip it shows stays the one it shows once opened again. */
  close: (origin?: ChangeOrigin) => ModelCallResult;
  /** The commands of its notes, its Notes menu's in every view: quantize, legato, reverse, split, chop, fit to the scale, the time deleted or repeated, find… each one step. */
  readonly commands: NoteCommands;
  readonly confirm?: string;
  /** Stops following the clips and their sources. */
  destroy: () => void;
  get: () => ClipViewState;
  readonly id: string;
  readonly label: string;
  /**
   * Has the clip shown loop `[from, to]` of its source, in beats, as its
   * brace does: held to its source, a step long at least, on the step; a clip
   * that played once loops from then. A drag (`reason: "drag"`) is one
   * gesture of the clips, which their `end` commits, one step.
   */
  loop: (
    window: readonly [number, number],
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The beats of its source the clip shown loops, from and to: what its brace marks; none while it plays once. */
  loopWindow: () => readonly [number, number] | undefined;
  /** A place of the clip's source, in its beats, as bars from the source's start: `"1.3.1"`. */
  nameOf: (beat: number) => string;
  /**
   * The notes of the MIDI clip shown, its source's, in the source's own time:
   * what a piano roll edits. Each change is written to the source, the
   * clip's own first, one step of undo; while a gesture goes on, the clip
   * draws them as they are. With no MIDI clip shown, it is empty and refuses
   * an edit, saying why.
   */
  readonly notes: Sequence;
  /**
   * How the notes spread across a roll's width: the zoom, from the source's
   * whole length fitting beside the keys, and the grid that follows it. The
   * roll measures it and zooms it, in every view.
   */
  readonly notesAxis: TimeAxis;
  /** The grid over `notesAxis`, as a person and an agent set it: following the zoom or fixed, in triplets, on or off. */
  readonly notesGrid: GridModel;
  /** How tall a roll's rows are: Alt and the wheel zoom them. */
  readonly notesRows: PitchAxis;
  /**
   * What a roll shows of the notes, in bars of the source: an agent reads it
   * and zooms it, a person on the roll, which reports it back (`asked`,
   * `report`).
   */
  readonly notesView: View;
  /** Shows the clip asked for, by its name or id; none asked, the clip selected, else the one it showed. */
  open: (clip?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** The clip shown, now. */
  shown: () => Item | undefined;
  /** The pitches a roll sounds now, through `audition`. */
  sounding: () => readonly number[];
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** The tools of its notes: draw or select, the rows folded, the scale lit, the lanes shown. */
  readonly tools: NoteTools;
  /**
   * Has the clip shown play `[from, to]` of its source, in beats, as its trim
   * handles do: its sound stays where it is in time, the clip's edges move.
   * Held to its source, to a step at least and to the arrangement's start, on
   * the step; a drag (`reason: "drag"`) is one gesture of the clips, which
   * their `end` commits, one step.
   */
  trim: (
    window: readonly [number, number],
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The beats of its source the clip shown plays, from and to: what an editor marks. */
  window: () => readonly [number, number] | undefined;
}

/** Where in its source a beat of the arrangement falls, for a clip: held to the stretch it plays, read from its end when it plays backwards. */
export function sourceBeatOf(clip: Item, beat: number) {
  const offset = clip.offset ?? 0;
  const into = Math.min(Math.max(beat - clip.start, 0), clip.length);
  return clip.reversed ? offset + clip.length - into : offset + into;
}

/** The beat of the arrangement that plays a place of a clip's source: held to the clip. */
export function beatOfSource(clip: Item, place: number) {
  const offset = clip.offset ?? 0;
  const into = Math.min(Math.max(place - offset, 0), clip.length);
  return clip.start + (clip.reversed ? clip.length - into : into);
}

/** The start, length and offset of a clip that plays `[from, to]` of its source, its sound where it was in time. */
export function trimmedTo(clip: Item, [from, to]: readonly [number, number]) {
  const offset = clip.offset ?? 0;
  if (clip.reversed) {
    // Backwards, the source's end is heard first: it is the clip's start in time.
    return {
      length: to - from,
      offset: from,
      start: clip.start - (to - (offset + clip.length)),
    };
  }
  return { length: to - from, offset: from, start: clip.start + from - offset };
}

/** What a roll of a clip's notes spans when there is no clip: four bars. */
const EMPTY_LENGTH = 16;
const NONE: readonly Item[] = [];
/** The pitches a clip's notes take: a piano's keys. */
const RANGE = { max: 108, min: 21 };
/** px a roll's keys take beside its notes: their 3.5rem. */
const KEYS_WIDTH = 56;

/**
 * What shows the clip selected, under an arrangement, with no framework and no
 * DOM: open or closed, and the clip shown, the selection's first while it is
 * open. Its `notes`, a sequence a piano roll edits, are the MIDI clip's, read
 * from and written to `sources`; a clip that plays a source with others gets
 * its own copy on its first edit, in the same step. An agent opens and closes
 * it, reads what it shows, and edits the notes through `notes`, as its
 * sequence does.
 */
export function createClipView(options: {
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  /** The beat the transport is at: where in the clip's source a split of its notes cuts, with no place asked. */
  beat?: () => number;
  confirm?: string;
  id?: string;
  /** px a roll's keys take beside the notes, which fit the rest of its width. @default 56 */
  keysWidth?: number;
  label?: string;
  /** What names a place in bars, for an agent: the notes' own, from the source's start. */
  places?: Places;
  /** Plays a key pressed or let go on MIDI tracks, now, a key let go where it was pressed: a player's `monitor`. What a roll auditions sounds through it. */
  play?: (tracks: readonly string[], event: NoteEvent) => void;
  /** The clips it shows. */
  sequence: Sequence;
  sources: Sources;
}): ClipView {
  const { sequence, sources } = options;
  const batch = options.batch ?? (<T>(run: () => T) => run());
  const listeners = new Set<(change: ModelChange) => void>();
  let state: ClipViewState = { clip: null, open: false };

  const shown = () =>
    state.clip === null
      ? undefined
      : sequence.get().find((item) => item.id === state.clip);
  /** The MIDI source the clip shown plays, which its notes edit: none for a sound, a joined clip or no clip. */
  const midiOf = (clip: Item | undefined): MidiSource | undefined => {
    if (!clip || clip.parts) {
      return;
    }
    const found = sources.source(sourceIdOf(clip));
    return found?.kind === "midi" ? found : undefined;
  };
  const lengthNow = () => midiOf(shown())?.length ?? EMPTY_LENGTH;
  const places = options.places ?? placesOf(DEFAULT_TEMPO);

  const id = options.id ?? "clip-view";
  const notes = createSequence(
    {
      id: `${id}-notes`,
      kind: "notes",
      label: "Clip notes",
      length: EMPTY_LENGTH,
      range: RANGE,
      step: 0.25,
    },
    { places: { ...places, length: lengthNow } }
  );
  const notesAxis = createTimeAxis({
    duration: lengthNow(),
    header: options.keysWidth ?? KEYS_WIDTH,
  });
  const notesGrid = createGrid(notesAxis, {
    id: `${id}-notes-grid`,
    label: "Clip notes grid",
  });
  const notesRows = createPitchAxis(RANGE);
  const tools = createNoteTools({
    id: `${id}-tools`,
    label: "Clip notes tools",
  });
  const notesView = createView({
    duration: EMPTY_LENGTH,
    id: `${id}-notes-view`,
    label: "Clip notes view",
    look: false,
    places: { ...places, length: lengthNow },
    selection: () => selectionOf(notes),
  });

  const commands = createNoteCommands({
    axis: notesAxis,
    // A legato's last notes reach where the clip loops, else where its source ends.
    end: () => loopWindow()?.[1] ?? lengthNow(),
    grid: notesGrid,
    id: `${id}-commands`,
    label: "Clip notes commands",
    notes,
    places: { ...places, length: lengthNow },
    position: () => {
      const clip = shown();
      return clip && options.beat
        ? sourcePlaceIn(clip, options.beat() - clip.start, sources.loopOf(clip))
        : 0;
    },
    refusal: () => refusal(),
    tools,
  });

  /** While the notes are put from the source, or written to it: neither hears the other. */
  let busy = false;
  /** The source's notes last put in `notes`. */
  let synced: readonly Item[] | undefined;

  /** Puts the source's notes in `notes`, when they are not the ones there, and spreads its length across the roll. */
  const sync = () => {
    notesAxis.setDuration(lengthNow());
    if (busy) {
      return;
    }
    const target = midiOf(shown())?.notes ?? NONE;
    if (target === synced) {
      return;
    }
    synced = target;
    if (target !== notes.get()) {
      busy = true;
      try {
        notes.set(target, { reason: "source", source: "programmatic" });
      } finally {
        busy = false;
      }
    }
  };

  /** The pitches a roll sounds now. */
  const held = new Set<number>();
  const letGo = (pitch: number) => {
    held.delete(pitch);
    options.play?.([], { on: false, pitch, velocity: 0 });
  };
  /** Lets every pitch sounding go, so none rings on. */
  const silence = () => {
    for (const pitch of [...held]) {
      letGo(pitch);
    }
  };
  const audition: ClipView["audition"] = (pitch, velocity) => {
    if (held.has(pitch)) {
      letGo(pitch);
    }
    const clip = shown();
    if (
      velocity <= 0 ||
      !(clip && state.open && tools.get().preview) ||
      refusal()
    ) {
      return;
    }
    held.add(pitch);
    options.play?.([clip.lane], { on: true, pitch, velocity });
  };

  /** What sounds, for an agent: nothing while nothing does. */
  const soundingRead = () =>
    held.size > 0
      ? { sounding: [...held].map((pitch) => noteName(pitch)) }
      : {};

  const tell = (
    next: ClipViewState,
    origin: ChangeOrigin,
    reason: string
  ): ModelCallResult => {
    const previous = state;
    if (previous.clip === next.clip && previous.open === next.open) {
      return { ok: true };
    }
    state = next;
    if (previous.clip !== next.clip || (previous.open && !next.open)) {
      silence();
      // A drag of the notes of the clip shown before, or of the view closed, ends with it, put back, and that clip draws its own notes again.
      busy = true;
      try {
        notes.cancel();
      } finally {
        busy = false;
      }
      if (previous.clip !== null) {
        sources.preview(previous.clip, undefined);
      }
    }
    sync();
    if (next.open && (previous.clip !== next.clip || !previous.open)) {
      // A roll opens on the clip's notes, whole.
      notesAxis.zoomTo(null);
      notesView.showAll({ reason: "open", source: origin.source });
    }
    const change = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: state,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
    return { ok: true };
  };

  const find = (asked: unknown) =>
    sequence
      .get()
      .find((item) => item.id === asked || (item.name ?? "") === asked);

  const open: ClipView["open"] = (asked, origin = {}) => {
    if (asked !== undefined) {
      const clip = find(asked);
      if (!clip) {
        return { error: `No clip is ${String(asked)}.`, ok: false };
      }
      return tell({ clip: clip.id, open: true }, origin, "open");
    }
    const [selected] = sequence.selection();
    return tell({ clip: selected ?? state.clip, open: true }, origin, "open");
  };

  const close: ClipView["close"] = (origin = {}) =>
    tell({ ...state, open: false }, origin, "close");

  /** Where the source a clip plays ends, in its beats; none for a joined clip. */
  const sourceEnd = (clip: Item) => {
    const source = clip.parts ? undefined : sources.source(sourceIdOf(clip));
    return source ? lengthOf(source) : undefined;
  };

  /** Why the notes take no edit now, or nothing when they do. */
  const refusal = () => {
    const clip = shown();
    if (!clip) {
      return "The clip view shows no clip: open it on a MIDI clip.";
    }
    if (clip.parts) {
      return `${clip.name ?? "The clip"} is joined: its parts' notes are edited on their own.`;
    }
    return midiOf(clip)
      ? undefined
      : `${clip.name ?? "The clip"} plays a sound: it has no notes.`;
  };

  /** Writes what `notes` holds to the clip's source, its own first, one step. */
  const write = (origin: ChangeOrigin) => {
    const clip = shown();
    if (!clip) {
      return;
    }
    busy = true;
    let done: ModelCallResult;
    try {
      sources.preview(clip.id, undefined);
      done = batch(() => {
        const owned = sources.own(clip.id, origin);
        return owned.ok && owned.source
          ? sources.setNotes(owned.source, notes.get(), origin)
          : owned;
      });
    } finally {
      busy = false;
    }
    if (done.ok) {
      synced = notes.get();
    } else {
      synced = undefined;
    }
    sync();
  };

  const stops = [
    notes.guard((_, details) => {
      const why = busy ? undefined : refusal();
      if (why) {
        details.cancel(why);
      }
    }),
    notes.subscribe((change) => {
      const clip = shown();
      if (busy || !clip) {
        return;
      }
      if (change.type === "change") {
        // A drag shows its notes on the clip as it goes; an edit made at once, or a gesture dropped, the source's.
        sources.preview(clip.id, change.gesture ? notes.get() : undefined);
        return;
      }
      write({ reason: change.reason, source: change.source });
    }),
    sequence.subscribe(() => {
      // Open, it follows the clip selected; a clip taken away is shown no more.
      const [selected] = sequence.selection();
      let { clip } = state;
      if (state.open && selected !== undefined) {
        clip = selected;
      }
      if (clip !== null && !find(clip)) {
        clip = null;
      }
      if (clip === state.clip) {
        sync();
      } else {
        tell({ ...state, clip }, { source: "programmatic" }, "selection");
      }
    }),
    sources.subscribe(sync),
    // Previewing no more, what sounds is let go.
    tools.subscribe(() => {
      if (!tools.get().preview) {
        silence();
      }
    }),
  ];

  /** The clip shown and its source, or why there is none to `verb` it in. */
  const withSource = (verb: string) => {
    const clip = shown();
    if (!clip) {
      return { error: "The clip view shows no clip.", ok: false as const };
    }
    if (clip.parts) {
      return {
        error: `${clip.name ?? "The clip"} is joined: split it to ${verb} its parts.`,
        ok: false as const,
      };
    }
    const source = sources.source(sourceIdOf(clip));
    if (!source) {
      return {
        error: `${clip.name ?? "The clip"} has no source to ${verb} it in.`,
        ok: false as const,
      };
    }
    return { clip, ok: true as const, source };
  };
  /** A beat on the clips' step. */
  const onStep = (beat: number) =>
    Math.round(beat / sequence.spec.step) * sequence.spec.step;

  const trim: ClipView["trim"] = (asked, origin = {}) => {
    const found = withSource("trim");
    if (!found.ok) {
      return found;
    }
    const { clip, source } = found;
    const { step } = sequence.spec;
    const on = onStep;
    const offset = clip.offset ?? 0;
    const end = offset + clip.length;
    // Its start in time stays at the arrangement's start or after it.
    const earliest = clip.reversed ? 0 : Math.max(0, offset - clip.start);
    const latest = clip.reversed
      ? Math.min(lengthOf(source), end + clip.start)
      : lengthOf(source);
    const [askedFrom, askedTo] = asked;
    const from = Math.max(earliest, Math.min(on(askedFrom), latest - step));
    const to = Math.min(latest, Math.max(on(askedTo), from + step));
    if (from === offset && to === end) {
      return { ok: true };
    }
    const edit = () =>
      sequence.edit(
        [{ fields: trimmedTo(clip, [from, to]), id: clip.id, type: "set" }],
        origin
      );
    return origin.reason === "drag" ? dragStep(sequence, origin, edit) : edit();
  };

  /** Beats of the source the clip shown plays. */
  const window: ClipView["window"] = () => {
    const clip = shown();
    if (!clip || clip.parts) {
      return;
    }
    const from = clip.offset ?? 0;
    return [from, from + clip.length];
  };

  const loopWindow: ClipView["loopWindow"] = () => {
    const clip = shown();
    return clip && !clip.parts ? sources.loopOf(clip) : undefined;
  };

  const loop: ClipView["loop"] = (asked, origin = {}) => {
    const found = withSource("loop");
    if (!found.ok) {
      return found;
    }
    const { clip, source } = found;
    const { step } = sequence.spec;
    const last = lengthOf(source);
    const from = Math.max(0, Math.min(onStep(asked[0]), last - step));
    const to = Math.min(last, Math.max(onStep(asked[1]), from + step));
    const now = sources.loopOf(clip);
    if (now?.[0] === from && now[1] === to) {
      return { ok: true };
    }
    const edit = () =>
      sequence.edit(
        [{ fields: { loop: [from, to] }, id: clip.id, type: "set" }],
        origin
      );
    return origin.reason === "drag" ? dragStep(sequence, origin, edit) : edit();
  };

  /** Two places asked in bars of the source, each one left out kept where `now` has it; none when one is not a place. */
  const edgesAsked = (
    args: readonly unknown[],
    now: readonly [number, number]
  ) => {
    const [from, to] = [0, 1].map((index) => {
      const asked = args[index];
      return asked === undefined || asked === null
        ? now[index]
        : places.parse(asked);
    });
    return from === undefined || to === undefined
      ? undefined
      : ([from, to] as const);
  };

  /** An agent's trim or loop, in bars of the source, each edge left out where it is: a loop asked of a clip that plays once, over what it plays. */
  const edgesCall = (
    action: "loop" | "trim",
    args: readonly unknown[],
    origin: ChangeOrigin
  ): ModelCallResult => {
    const looping = action === "loop";
    const set = looping ? loop : trim;
    const now = looping ? (loopWindow() ?? window()) : window();
    if (!now) {
      return set([0, 0], origin);
    }
    const edges = edgesAsked(args, now);
    return edges
      ? set(edges, origin)
      : {
          error: `${looping ? "Loop" : "Trim"} takes places in bars of the clip's source, as "1.3".`,
          ok: false,
        };
  };

  return {
    audition,
    agent: {
      actions: ["open", "close", "trim", "loop"],
      call: (action, args, origin) => {
        if (action === "open") {
          return open(args[0], origin);
        }
        if (action === "trim" || action === "loop") {
          return edgesCall(action, args, origin);
        }
        return action === "close"
          ? close(origin)
          : { error: `The clip view has no ${action}.`, ok: false };
      },
      component: "clip-view",
      read: () => {
        const clip = shown();
        const plays = window();
        const loops = loopWindow();
        return {
          clip: clip ? (clip.name ?? clip.id) : null,
          open: state.open,
          ...(clip
            ? {
                kind: sources.kindOf(clip) ?? "none",
                ...(plays
                  ? { plays: plays.map((beat) => places.nameOf(beat)) }
                  : {}),
                ...(loops
                  ? { loops: loops.map((beat) => places.nameOf(beat)) }
                  : {}),
                ...(sourceEnd(clip) === undefined
                  ? {}
                  : { sourceEnds: places.nameOf(sourceEnd(clip) ?? 0) }),
              }
            : {}),
          ...(refusal() && clip ? { editable: false } : {}),
          ...soundingRead(),
        };
      },
    },
    close,
    commands,
    confirm: options.confirm,
    destroy: () => {
      silence();
      for (const stop of stops) {
        stop();
      }
    },
    get: () => state,
    id,
    label: options.label ?? "Clip view",
    loop,
    loopWindow,
    nameOf: places.nameOf,
    notes,
    notesAxis,
    notesGrid,
    notesRows,
    notesView,
    open,
    shown,
    sounding: () => [...held],
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tools,
    trim,
    window,
  };
}
