import { DEFAULT_TEMPO } from "@/lib/engine/time";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";
import { createSequence, type Item, type Sequence } from "@/models/sequence";
import { type MidiSource, type Sources, sourceIdOf } from "@/models/sources";
import { type Places, placesOf } from "@/models/time";

/** Whether the clip view is shown, and the clip it shows: `null` for none. */
export interface ClipViewState {
  clip: string | null;
  open: boolean;
}

export interface ClipView {
  readonly agent: AgentFace;
  /** Hides it: the clip it shows stays the one it shows once opened again. */
  close: (origin?: ChangeOrigin) => ModelCallResult;
  readonly confirm?: string;
  /** Stops following the clips and their sources. */
  destroy: () => void;
  get: () => ClipViewState;
  readonly id: string;
  readonly label: string;
  /**
   * The notes of the MIDI clip shown, its source's, in the source's own time:
   * what a piano roll edits. Each change is written to the source, the
   * clip's own first, one step of undo; while a gesture goes on, the clip
   * draws them as they are. With no MIDI clip shown, it is empty and refuses
   * an edit, saying why.
   */
  readonly notes: Sequence;
  /** Shows the clip asked for, by its name or id; none asked, the clip selected, else the one it showed. */
  open: (clip?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** The clip shown, now. */
  shown: () => Item | undefined;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** The beats of its source the clip shown plays, from and to: what an editor marks. */
  window: () => readonly [number, number] | undefined;
}

/** What a roll of a clip's notes spans when there is no clip: four bars. */
const EMPTY_LENGTH = 16;
const NONE: readonly Item[] = [];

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
  confirm?: string;
  id?: string;
  label?: string;
  /** What names a place in bars, for an agent: the notes' own, from the source's start. */
  places?: Places;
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

  const notes = createSequence(
    {
      id: `${options.id ?? "clip-view"}-notes`,
      kind: "notes",
      label: "Clip notes",
      length: EMPTY_LENGTH,
      range: { max: 108, min: 21 },
      step: 0.25,
    },
    { places: { ...places, length: lengthNow } }
  );

  /** While the notes are put from the source, or written to it: neither hears the other. */
  let busy = false;
  /** The source's notes last put in `notes`. */
  let synced: readonly Item[] | undefined;

  /** Puts the source's notes in `notes`, when they are not the ones there. */
  const sync = () => {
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
    sync();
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
  ];

  /** Beats of the source the clip shown plays. */
  const window: ClipView["window"] = () => {
    const clip = shown();
    if (!clip || clip.parts) {
      return;
    }
    const from = clip.offset ?? 0;
    return [from, from + clip.length];
  };

  return {
    agent: {
      actions: ["open", "close"],
      call: (action, args, origin) => {
        if (action === "open") {
          return open(args[0], origin);
        }
        return action === "close"
          ? close(origin)
          : { error: `The clip view has no ${action}.`, ok: false };
      },
      component: "clip-view",
      read: () => {
        const clip = shown();
        const plays = window();
        return {
          clip: clip ? (clip.name ?? clip.id) : null,
          open: state.open,
          ...(clip
            ? {
                kind: sources.kindOf(clip) ?? "none",
                ...(plays
                  ? { plays: plays.map((beat) => places.nameOf(beat)) }
                  : {}),
              }
            : {}),
          ...(refusal() && clip ? { editable: false } : {}),
        };
      },
    },
    close,
    confirm: options.confirm,
    destroy: () => {
      for (const stop of stops) {
        stop();
      }
    },
    get: () => state,
    id: options.id ?? "clip-view",
    label: options.label ?? "Clip view",
    notes,
    open,
    shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    window,
  };
}
