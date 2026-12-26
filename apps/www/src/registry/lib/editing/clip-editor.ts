import { createScrub } from "@/engine/scrub";
import { renderScript, ScriptSound, type SoundSamples } from "@/engine/sound";
import type { ClipView } from "@/models/clip-view";
import type { ModelCallResult } from "@/models/model";
import type { Item, Sequence } from "@/models/sequence";
import {
  type AudioSource,
  beatsOf,
  type ClipSource,
  type KeptSound,
  type SoundEdit,
  type Sources,
  secondsOf,
  sourceIdOf,
} from "@/models/sources";
import {
  type Audio,
  type CallEdit,
  clipOf,
  createGuides,
  cuesBy,
  cuesWith,
  edited,
  gainLineOf,
  handAfter,
  listedEdit,
  listedEditOf,
  pressedValues,
} from "@/registry/lib/editing/audio-editor";
import {
  createAudition,
  listened,
  notesIn,
} from "@/registry/lib/editing/audio-editor-sound";
import type {
  ScrubDetails,
  WaveformAudition,
} from "@/registry/primitives/waveform/audition";
import type { WaveformClip } from "@/registry/primitives/waveform/clip";
import {
  timeAfter,
  type WaveformEdit,
} from "@/registry/primitives/waveform/edits";
import type { WaveformFrequencyScale } from "@/registry/primitives/waveform/frequencies";
import {
  FRAME_LOOK,
  SPECTROGRAM_LOOK,
  WAVE_LOOK,
  type WaveformFrameLook,
  type WaveformSpectrogramLook,
  type WaveformViewKind,
  type WaveformWaveLook,
} from "@/registry/primitives/waveform/look";
import { markersAfter } from "@/registry/primitives/waveform/markers";

/** A sound with its samples in memory: as it is, or one kept in a file once they are read. */
type HeldSource = AudioSource & { channels: readonly Float32Array[] };

const isHeld = (source: AudioSource): source is HeldSource =>
  source.channels !== undefined;

/** Samples at their rate: what a sound is made of. */
export interface Samples {
  channels: readonly Float32Array[];
  rate: number;
}

/** The sounds a script opens by name, as the engine reads them: each source's first sound, under the name its script gives it. */
export type SoundNames = Record<string, SoundSamples>;

/**
 * Where an app keeps the sounds the scripts open by name beside `names`, so
 * they outlive the page: a project's storage (CLP-025). One it frees is let
 * go of `names` while no edit is made or heard, and read back for the next.
 */
export interface SoundKeeper {
  /** Whether the sound of that name, kept, is let go of `names` between edits: a long one. */
  frees: (name: string) => boolean;
  /** Whether it keeps a sound of that name: no other sound is given the name. */
  has: (name: string) => boolean;
  /** The samples of the sound of that name, read; `null` when they cannot be. */
  read: (name: string) => Promise<SoundSamples | null>;
}

/** What a script opens a sound by: `audio('beat.wav')`. */
const OPENS = /audio\('([^']+)'\)/g;

/** The names of the sounds a script opens, each once. */
const namesIn = (script: string) => [
  ...new Set(Array.from(script.matchAll(OPENS), ([, name]) => name ?? "")),
];

/** The names of the sounds an edited sound opens: its first sound's, and those of the sounds pasted into it, each once. */
export const namesOf = ({ base, edits }: Pick<AudioSource, "base" | "edits">) =>
  namesIn(
    [base ?? "", ...(edits ?? []).map((edit) => edit.sound ?? "")].join("")
  );

/** What makes a clip's sound edited and heard: audio.js on the page, a stand-in in a test. */
export interface ClipEngine {
  /** Plays an edit being made, until `null`: the sound with it, `script` giving it. */
  audition: (
    heard: WaveformAudition | null,
    script: (edit: WaveformEdit | null) => string
  ) => void;
  remove: () => void;
  /** What a script comes to; `null` when it made nothing. */
  render: (script: string) => Promise<Samples | null>;
  /** Plays the moment at `time` of `sound` while it is held, until `null`. */
  scrub: (time: number | null, details: ScrubDetails, sound: Samples) => void;
}

/**
 * audio.js on the page's context, which it never closes: it makes the edits'
 * scripts, plays an edit as it is being made and a moment held. The sounds
 * the scripts open by name are `sources`, which the clip editor fills.
 */
export function createSoundEngine({
  context,
  sources,
}: {
  context: () => AudioContext | null;
  sources: SoundNames;
}): ClipEngine {
  let draft: ReturnType<typeof createAudition> | undefined;
  let drafted: ScriptSound | undefined;
  let scriptOf: (edit: WaveformEdit | null) => string = () => "";
  const voice = createScrub({ context });
  return {
    audition: (heard, script) => {
      if (!heard) {
        draft?.stop();
        return;
      }
      scriptOf = script;
      if (!draft) {
        drafted = new ScriptSound({ context, sources });
        draft = createAudition(drafted, (edit) => scriptOf(edit));
      }
      draft.play(heard);
    },
    remove: () => {
      voice.remove();
      draft?.stop();
      drafted?.dispose();
    },
    render: async (script) => {
      const { channels, length, sampleRate } = await renderScript(
        script,
        sources
      );
      return length ? { channels, rate: sampleRate } : null;
    },
    scrub: (time, { band }, { channels, rate }) => {
      if (time === null) {
        voice.stop();
        return;
      }
      voice
        .play({ channels, sampleRate: rate }, time, "hybrid", band)
        .catch(() => undefined);
    },
  };
}

/** How the editor's waveform draws a sound: its view, and the look of each. */
export interface ClipLook {
  frameLook: WaveformFrameLook;
  frequencyScale: WaveformFrequencyScale;
  spectrogramLook: WaveformSpectrogramLook;
  view: WaveformViewKind;
  waveLook: WaveformWaveLook;
}

/** What the editor's waveform draws of the clip shown, in seconds of its sound. */
export interface ClipSound extends Samples {
  /** Beats of the sound a second of it is, through its tempo changes: where its warp markers put it. */
  beats: (seconds: number) => number;
  /** Where its sounds start and end, found in it, moved and put by hand. */
  cues: readonly number[];
  duration: number;
  /** The gain line last drawn, while it is the last edit. */
  gainLine: readonly (readonly [number, number])[];
  /** What the waveform is called, to a person and an agent. */
  label: string;
  /** The stretch the clip loops, when it does: what its brace marks. */
  loop?: readonly [number, number];
  /** Its silences. */
  pauses: readonly (readonly [number, number])[];
  /** A step of the arrangement and a bar, in seconds: what the keys move by. */
  steps: { large: number; small: number };
  /** The stretch the clip plays. */
  window: readonly [number, number];
}

/** How the editor's waveform draws the sound at first: its wave, as the transport's does, its channels in one row, which the look's lanes split. */
const FIRST_LOOK: ClipLook = {
  frameLook: FRAME_LOOK,
  frequencyScale: "log",
  spectrogramLook: SPECTROGRAM_LOOK,
  view: "wave",
  waveLook: { ...WAVE_LOOK, lanes: "one" },
};

/** Beats in a bar of the arrangement's meter. */
const BAR = 4;

/** Why an edit was not made. */
const NO_SOUND: ModelCallResult = {
  error: "The clip view shows no sound to edit.",
  ok: false,
};
const SOUND_CHANGED: ModelCallResult = {
  error: "The sound changed while the edit was made: ask it again.",
  ok: false,
};

/** What is not a letter, a digit or a dash of a sound's name. */
const NOT_A_NAME = /[^\w-]/g;

/** What the engine finds in samples, once for each. */
const found = new WeakMap<readonly Float32Array[], Audio>();
const listenedTo = ({ channels, rate }: HeldSource) => {
  const known = found.get(channels);
  if (known) {
    return known;
  }
  const heard = listened(channels, rate, channels[0]?.length ?? 0);
  found.set(channels, heard);
  return heard;
};

/**
 * How an edit of the engine's list moves the sound, once made of `before`
 * seconds into `after`: what was after its stretch comes as much sooner or
 * later, and what was in it is scaled with it. `null` when its length stays.
 */
export function movedBy(
  { range }: CallEdit,
  before: number,
  after: number
): WaveformEdit | null {
  const [start, end] = range;
  return after === before
    ? null
    : {
        mode: "stretch",
        range,
        to: Math.max(start, end + after - before),
        track: null,
        type: "length",
      };
}

/**
 * Where a clip's edges are in its sound once `edit` is made, a sound `length`
 * seconds long then: on the same moments, a step long at least. Its offset
 * and length, in beats.
 */
export function edgesAfter(
  clip: Pick<Item, "length" | "offset">,
  tempo: number,
  edit: WaveformEdit,
  length: number,
  step: number
) {
  const inSeconds = (beats: number) => (beats * 60) / tempo;
  const inBeats = (time: number) => (time * tempo) / 60;
  const at = (time: number) =>
    Math.min(Math.max(timeAfter(time, edit), 0), length);
  const from = inSeconds(clip.offset ?? 0);
  const start = at(from);
  const end = at(from + inSeconds(clip.length));
  return {
    length: Math.max(inBeats(end - start), step),
    offset: inBeats(start),
  };
}

/** How long a sound is, in seconds. */
const durationOf = ({ channels, rate }: HeldSource) =>
  (channels[0]?.length ?? 0) / rate;

/**
 * What edits the sound of the audio clip shown in the clip view, as an audio
 * editor edits its sound: each edit the waveform asks is made by the engine
 * over the sound as it was first (`base`, with every edit so far), and
 * written to the clip's own copy of its source with its edges on the same
 * moments of the sound, one step of the arrangement's undo. A cue put or
 * taken off by hand changes no sample. The marks of an edit, the stretch
 * heard while one is made and the moment scrubbed are an audio editor's.
 * A source's first sound is opened by name in the scripts (`audio('beat.wav')`),
 * from `names`, which the engine reads; a `keeper` keeps them beside it, and
 * one it frees is in `names` only while an edit is made or heard.
 */
export function createClipEditor(options: {
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  clipView: ClipView;
  /** Where the app keeps the sounds opened by name beside `names`: none keeps them in memory only. */
  keeper?: SoundKeeper;
  /** The sounds the scripts open by name: the same record the engine reads. */
  names?: SoundNames;
  sequence: Sequence;
  sources: Sources;
}) {
  const { clipView, keeper, sequence, sources } = options;
  const names = options.names ?? {};
  const batch = options.batch ?? (<T>(run: () => T) => run());
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  let engine: ClipEngine | null = null;
  /** The last edit asked, until it is written: the next is made after it. None while none is made. */
  let turn: Promise<ModelCallResult> | null = null;
  /** The stretch selected in the waveform, which a process is made over; `null` for none. */
  let selection: readonly [number, number] | null = null;
  /** What was copied, as a script of the sound it was copied from. */
  let copied = "";
  /** The last copy asked: one that waited for an edit gives way to it. */
  let copying: WaveformClip | null = null;
  const changed = new Set<() => void>();
  // Made again or taken back, the sound is not the one the marks were over.
  const guides = createGuides({
    subscribe: (listener) => {
      changed.add(listener);
      return () => changed.delete(listener);
    },
  });
  const clearMarks = () => {
    for (const listener of changed) {
      listener();
    }
  };

  /** A source's sound as a script of the engine, the same for the same samples: its name, opened from `names`. */
  const named = new WeakMap<readonly Float32Array[], string>();
  const baseOf = (source: HeldSource) => {
    if (source.base) {
      return source.base;
    }
    const known = named.get(source.channels);
    if (known) {
      return known;
    }
    const stem = source.id.replace(NOT_A_NAME, "-");
    let name = `${stem}.wav`;
    for (let index = 2; name in names || keeper?.has(name); index += 1) {
      name = `${stem}-${index}.wav`;
    }
    names[name] = { channels: source.channels, sampleRate: source.rate };
    const script = `audio('${name}')`;
    named.set(source.channels, script);
    return script;
  };

  /** The sounds being read back into `names`, by name. */
  const readingNames = new Map<string, Promise<void>>();
  /** Has every sound `script` opens by name in `names`: those the keeper keeps are read back. */
  const opened = (script: string) =>
    Promise.all(
      namesIn(script)
        .filter((name) => !(name in names))
        .map((name) => {
          let reading = readingNames.get(name);
          if (!reading) {
            reading = (keeper?.read(name) ?? Promise.resolve(null))
              .then((samples) => {
                if (samples) {
                  names[name] = samples;
                }
              })
              .catch(() => undefined)
              .finally(() => readingNames.delete(name));
            readingNames.set(name, reading);
          }
          return reading;
        })
    );
  /** The edit heard as it is made, while it is. */
  let hearing: WaveformAudition | null = null;
  /** Lets go of the sounds of `names` the keeper frees, while no edit is made or heard: the next reads them back. */
  const letGo = () => {
    if (turn || hearing || !keeper) {
      return;
    }
    for (const name of Object.keys(names)) {
      if (keeper.frees(name)) {
        Reflect.deleteProperty(names, name);
      }
    }
  };

  /** The samples read of the sound kept in a file that is shown, while it is, and each source of it with them: they go together. */
  let read:
    | {
        channels: readonly Float32Array[];
        held: WeakMap<AudioSource, HeldSource>;
        kept: KeptSound;
      }
    | undefined;
  let reading: KeptSound | undefined;
  /** A sound with its samples: those it holds, or, kept in a file, those read; none while they are read, which it starts while the view is open. */
  const held = (source: AudioSource): HeldSource | undefined => {
    if (isHeld(source)) {
      return source;
    }
    const { kept } = source;
    if (!kept) {
      return;
    }
    if (read?.kept === kept) {
      const known = read.held.get(source);
      if (known) {
        return known;
      }
      const made = { ...source, channels: read.channels };
      read.held.set(source, made);
      return made;
    }
    // Read while the view is open only: closed, it holds no samples.
    if (reading !== kept && clipView.get().open) {
      reading = kept;
      sources
        .samples(source.id)
        .then((channels) => {
          if (reading === kept) {
            reading = undefined;
            if (channels) {
              read = { channels, held: new WeakMap(), kept };
              tell();
            }
          }
        })
        .catch(() => undefined);
    }
  };

  /** Keeps the samples of the sound shown as read once it is kept in a file in their place, as `before` held them. */
  const keptShown = (before: readonly ClipSource[]) => {
    const clip = clipView.shown();
    const id = clip && !clip.parts ? sourceIdOf(clip) : undefined;
    const was = before.find((each) => each.id === id);
    const now = sources.source(id);
    if (
      was?.kind === "audio" &&
      was.channels &&
      now?.kind === "audio" &&
      now.kept
    ) {
      read = { channels: was.channels, held: new WeakMap(), kept: now.kept };
    }
  };

  /** The audio clip shown and the sound it plays, its samples in memory; none for another clip, or while they are read. */
  const shown = (): { clip: Item; source: HeldSource } | undefined => {
    const clip = clipView.shown();
    const source =
      clip && !clip.parts ? sources.source(sourceIdOf(clip)) : undefined;
    const sound = source?.kind === "audio" ? held(source) : undefined;
    return clip && sound ? { clip, source: sound } : undefined;
  };

  /** Writes what an edit made to the clip's own source, its edges following `edit`; one step. */
  const commit = (
    clip: Item,
    source: AudioSource,
    next: Parameters<Sources["setSound"]>[1],
    edit: WaveformEdit | null,
    by: string
  ): ModelCallResult => {
    const origin = { reason: "edit", source: by };
    return batch(() => {
      const owned = sources.own(clip.id, origin);
      if (!(owned.ok && owned.source)) {
        return owned;
      }
      const done = sources.setSound(owned.source, next, origin);
      if (!(done.ok && edit && next.channels)) {
        return done;
      }
      const fields = edgesAfter(
        clip,
        source.tempo,
        edit,
        (next.channels[0]?.length ?? 0) / (next.rate ?? source.rate),
        sequence.spec.step
      );
      if (
        fields.offset === (clip.offset ?? 0) &&
        fields.length === clip.length
      ) {
        return done;
      }
      return sequence.edit([{ fields, id: clip.id, type: "set" }], origin);
    });
  };

  /** The script of the sound shown with its edits so far, and `more` after them. */
  const scriptOf = (source: HeldSource, more: readonly SoundEdit[] = []) =>
    edited(baseOf(source), [...(source.edits ?? []), ...more], null);

  /**
   * Runs `run` once the edits asked before are written, over the sound they
   * leave: the picture an edit is asked on draws those already. One that was
   * not made takes those asked after it with it, as they were of its sound.
   */
  const inTurn = async (
    run: () => Promise<ModelCallResult>
  ): Promise<ModelCallResult> => {
    const mine = turn
      ? turn.then((before) =>
          before.ok
            ? run()
            : {
                error: "The edit asked before it was not made: ask it again.",
                ok: false,
              }
        )
      : run();
    turn = mine;
    tell();
    try {
      return await mine;
    } finally {
      if (turn === mine) {
        turn = null;
        letGo();
        tell();
      }
    }
  };

  /** Has the engine make `edit` over the sound, then writes it if the clip shown still has that sound: a cue put or its file written meanwhile leaves it the same. */
  const make = async (
    using: ClipEngine,
    clip: Item,
    source: HeldSource,
    edit: WaveformEdit | CallEdit,
    by: string
  ): Promise<ModelCallResult> => {
    const made: SoundEdit =
      edit.type === "paste" ? { ...edit, sound: copied } : edit;
    const edits = [...(source.edits ?? []), made];
    const base = baseOf(source);
    const script = edited(base, edits, null);
    const samples = await opened(script)
      .then(() => using.render(script))
      .catch(() => null);
    if (!samples) {
      return { error: "The engine made nothing of that edit.", ok: false };
    }
    // Another clip, or the sound changed meanwhile: the edit was of a sound no longer there.
    const still = shown();
    if (
      still?.clip.id !== clip.id ||
      still.source.channels !== source.channels
    ) {
      return SOUND_CHANGED;
    }
    const moved =
      edit.type === "calls"
        ? movedBy(
            edit,
            durationOf(source),
            (samples.channels[0]?.length ?? 0) / samples.rate
          )
        : edit;
    const { cues } = still.source;
    const done = commit(
      still.clip,
      still.source,
      {
        base,
        channels: samples.channels,
        cues: moved
          ? markersAfter(cues ?? [], moved, durationOf(source))
          : cues,
        edits,
        rate: samples.rate,
      },
      moved,
      by
    );
    if (done.ok) {
      guides.mark(edit, by, listenedTo(source));
    }
    return done;
  };

  /** Has the edit `editOf` gives made of the clip shown, once its turn comes: it is worked out over the sound as it is then. */
  const askOf = async (
    editOf: () => WaveformEdit | CallEdit,
    by: string
  ): Promise<ModelCallResult> => {
    const asked = shown()?.clip.id;
    if (!asked) {
      return NO_SOUND;
    }
    return await inTurn(async () => {
      const now = shown();
      if (now?.clip.id !== asked) {
        return SOUND_CHANGED;
      }
      const { clip, source } = now;
      const edit = editOf();
      if (edit.type === "cue") {
        return commit(
          clip,
          source,
          { cues: handAfter(source.cues ?? [], edit) },
          null,
          by
        );
      }
      if (!engine) {
        return {
          error:
            "A sound is edited by audio.js, which is not connected here: `connect` an engine first.",
          ok: false,
        };
      }
      if (edit.type === "paste" && !copied) {
        return { error: "Nothing was copied to paste.", ok: false };
      }
      return await make(engine, clip, source, edit, by);
    });
  };
  const ask = async (edit: WaveformEdit | CallEdit, by: string) => {
    const done = await askOf(() => edit, by);
    if (!done.ok) {
      giveAgain();
    }
    return done;
  };

  /** Sounds worked out for a source, the same object while it is. */
  const drawn = new WeakMap<
    AudioSource,
    Omit<ClipSound, "label" | "loop" | "steps" | "window">
  >();
  /** The sound last drawn, the same object while its clip and its source are. */
  let last: { clip: Item; source: AudioSource; value: ClipSound } | undefined;
  /** Gives the sound shown again, the same samples in views of their own: a waveform draws the edit it asked until samples come. */
  const giveAgain = () => {
    const now = shown();
    const known = now && drawn.get(now.source);
    if (known) {
      drawn.set(now.source, {
        ...known,
        channels: known.channels.map((channel) => channel.subarray()),
      });
      last = undefined;
      tell();
    }
  };
  const sound = (): ClipSound | undefined => {
    const now = shown();
    if (!now) {
      return;
    }
    const { clip, source } = now;
    if (last?.clip === clip && last.source === source) {
      return last.value;
    }
    let known = drawn.get(source);
    if (!known) {
      const heard = listenedTo(source);
      const edits = source.edits ?? [];
      known = {
        channels: source.channels,
        cues: cuesBy(
          cuesWith(heard.cues, edits, null),
          source.cues ?? [],
          null
        ),
        duration: durationOf(source),
        gainLine: gainLineOf(edits, null),
        pauses: heard.pauses,
        beats: (seconds: number) => beatsOf(source, seconds),
        rate: source.rate,
      };
      drawn.set(source, known);
    }
    const from = secondsOf(source, clip.offset ?? 0);
    const looped = sources.loopOf(clip);
    const value: ClipSound = {
      ...known,
      ...(looped
        ? {
            loop: [secondsOf(source, looped[0]), secondsOf(source, looped[1])],
          }
        : {}),
      label: `${clip.name ?? "Clip"}'s sound`,
      steps: {
        large: secondsOf(source, BAR),
        small: secondsOf(source, sequence.spec.step),
      },
      window: [from, from + secondsOf(source, clip.length)],
    };
    last = { clip, source, value };
    return value;
  };

  /** Has the engine make its list's edit `name` at `values`, its first by default, over the selection, or what the clip plays: its loop, or its stretch. */
  const process = (
    name: string,
    values?: readonly (number | string)[],
    by = "pointer"
  ): Promise<ModelCallResult> => {
    const asked = listedEdit(name);
    if (!asked || asked.learns) {
      return Promise.resolve({
        error: `"${name}" is no edit of the engine's list made from a menu.`,
        ok: false,
      });
    }
    const over = selection;
    return askOf(() => {
      const now = sound() as ClipSound;
      return listedEditOf(asked, values ?? pressedValues(asked), {
        caret: 0,
        channels: now.channels.length,
        duration: now.duration,
        selection: over ?? now.loop ?? now.window,
      });
    }, by);
  };

  /** Plays an edit being made, until `null`, once the sounds it opens are read back. */
  const audition = (heard: WaveformAudition | null) => {
    const now = shown();
    hearing = engine && now ? heard : null;
    if (engine && now) {
      const script = (edit: WaveformEdit | null) =>
        scriptOf(now.source, edit ? [edit] : []);
      const opens = `${script(null)}${copied}`;
      if (heard && namesIn(opens).some((name) => !(name in names))) {
        opened(opens).then(() => {
          if (hearing && shown()?.source === now.source) {
            engine?.audition(hearing, script);
          }
        });
        return;
      }
      engine.audition(heard, script);
    } else if (engine) {
      engine.audition(null, () => "");
    }
    letGo();
  };

  let look = FIRST_LOOK;

  const stops = [
    clipView.subscribe(() => {
      selection = null;
      clearMarks();
      // The samples read of a sound no longer shown, or of the view closed, are let go.
      const clip = clipView.get().open ? clipView.shown() : undefined;
      const now =
        clip && !clip.parts ? sources.source(sourceIdOf(clip)) : undefined;
      if (read && !(now?.kind === "audio" && now.kept === read.kept)) {
        read = undefined;
      }
      // Nor does the sound last drawn hold them.
      if (!now) {
        last = undefined;
      }
      tell();
    }),
    sources.subscribe((change) => {
      // A sound kept in a file in place of its samples is the same sound: its samples stay read while it is shown.
      if (change.reason === "rewrite") {
        keptShown(change.previous as readonly ClipSource[]);
      } else if (change.type === "commit") {
        clearMarks();
      }
      tell();
    }),
  ];

  return {
    /** Takes an edit the waveform asks, by `by` (an agent, a key, a pointer): made, then written in one step. */
    ask,
    /** Plays an edit being made, until `null`. */
    audition,
    /** Uses `next` to make and hear the edits: `null` for none. */
    connect: (next: ClipEngine | null) => {
      engine?.remove();
      engine = next;
      tell();
    },
    /** Keeps what was copied of the sound shown, as it sounds now, for the pastes to come: with the edits being made, which its picture draws already, once they are. */
    copied: (clip: WaveformClip | null) => {
      const copy = () => {
        const now = shown();
        copied = clip && now ? clipOf(clip, scriptOf(now.source)) : "";
      };
      copying = clip;
      copy();
      // Before the edits asked after it: each waits for this one too.
      turn
        ?.then((done) => {
          if (done.ok && copying === clip) {
            copy();
          }
        })
        .catch(() => undefined);
    },
    destroy: () => {
      for (const stop of stops) {
        stop();
      }
      engine?.remove();
    },
    /** Whether an engine edits the sound here. */
    editable: () => engine !== null,
    /** The marks of the last edit an agent made, over the sound. */
    guides,
    /** Lets go of the sounds opened by name its keeper frees, while no edit is made or heard: what keeps them calls it once it keeps more. */
    letGo,
    /** How the waveform draws the sound: its view, and the look of each. */
    look: () => look,
    /** Whether an edit is being made. */
    making: () => turn !== null,
    /** The sounds the scripts open by name: what an engine reads them from. */
    names,
    /** The samples of the sound opened by `name`: in `names`, or read from its keeper, and not held; `null` when there are none. */
    namedSamples: async (name: string): Promise<SoundSamples | null> =>
      names[name] ?? (await keeper?.read(name)) ?? null,
    /** The notes heard in the sound, found once it is shown in the notes view. */
    notes: () => {
      const now = shown();
      if (!now || look.view !== "notes") {
        return;
      }
      // Worked out with the sound, once for each source.
      sound();
      const known = drawn.get(now.source);
      return known ? notesIn(known, "notes").notes : undefined;
    },
    /** Plays the moment at `time` of the sound shown, until `null`. */
    scrub: (time: number | null, details: ScrubDetails) => {
      const now = shown();
      if (engine && now) {
        engine.scrub(time, details, now.source);
      }
    },
    process,
    /** Keeps the stretch selected in the waveform, which a process is made over: `null` for none. */
    selected: (range: readonly [number, number] | null) => {
      selection = range;
    },
    /** What the waveform draws: the clip shown's sound, its cues, its silences and its gain line, and the stretch it plays. */
    sound,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Draws the sound another way: a view, or a look, as the waveform's menu or an agent asks. */
    turn: (next: Partial<ClipLook>) => {
      look = { ...look, ...next };
      tell();
    },
  };
}

export type ClipEditor = ReturnType<typeof createClipEditor>;

/** What a clip's edges are called, to a person and to a screen reader. */
export const CLIP_EDGE_LABELS = { end: "Clip end", start: "Clip start" };

/** A moment of the clip's sound, in its seconds, said in bars and beats of its source, as the clip view says them. */
export const placeIn =
  (clipView: Pick<ClipView, "nameOf">, editor: Pick<ClipEditor, "sound">) =>
  (time: number) =>
    clipView.nameOf(editor.sound()?.beats(time) ?? time);

/**
 * What a waveform takes from the clip editor: how it draws the sound, and
 * where its edits, what it copies, the marks of an edit, the stretch heard
 * and the moment scrubbed go. It edits, selects and zooms as an audio
 * editor's does.
 */
export function editorPropsOf(
  editor: ClipEditor,
  /** Hears why an edit asked could not be made, and nothing (`""`) once one is. */
  onSaid?: (said: string) => void
) {
  return {
    ...editor.look(),
    editable: true,
    onAudition: editor.audition,
    onClipChange: editor.copied,
    onEdit: (edit: WaveformEdit, details: { source: string }) => {
      editor
        .ask(edit, details.source)
        .then((done) => onSaid?.(done.ok ? "" : String(done.error ?? "")))
        .catch(() => undefined);
    },
    onFrameLookChange: (frameLook: WaveformFrameLook) =>
      editor.turn({ frameLook }),
    onFrequencyScaleChange: (frequencyScale: WaveformFrequencyScale) =>
      editor.turn({ frequencyScale }),
    onGuidesChange: editor.guides.set,
    onScrub: editor.scrub,
    onSelectionChange: editor.selected,
    onSpectrogramLookChange: (spectrogramLook: WaveformSpectrogramLook) =>
      editor.turn({ spectrogramLook }),
    onViewChange: (view: WaveformViewKind) => editor.turn({ view }),
    onWaveLookChange: (waveLook: WaveformWaveLook) => editor.turn({ waveLook }),
    selectable: true,
    zoomable: true,
  };
}
