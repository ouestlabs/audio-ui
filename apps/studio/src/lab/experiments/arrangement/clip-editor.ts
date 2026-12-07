import {
  markersAfter,
  type ScrubDetails,
  type WaveformAudition,
  type WaveformClip,
  type WaveformEdit,
} from "@/components/audio-ui/waveform/core";
import { timeAfter } from "@/components/audio-ui/waveform/core/edits";
import {
  FRAME_LOOK,
  SPECTROGRAM_LOOK,
  WAVE_LOOK,
} from "@/components/audio-ui/waveform/core/look";
import { createAudition } from "@/lab/experiments/audio-editor/audio-editor.audition";
import {
  clipOf,
  cuesBy,
  cuesWith,
  edited,
  gainLineOf,
  handAfter,
  type MadeEdit,
} from "@/lab/experiments/audio-editor/audio-editor.edits";
import { createGuides } from "@/lab/experiments/audio-editor/audio-editor.guides";
import type { Look } from "@/lab/experiments/audio-editor/audio-editor.picture";
import { wavOf } from "@/lab/experiments/audio-editor/audio-editor.record";
import { createScrub } from "@/lab/experiments/audio-editor/audio-editor.scrub";
import {
  listened,
  loadEngine,
  notesIn,
  render,
  soundOf,
} from "@/lab/experiments/audio-editor/audio-editor.sound";
import type { ClipView } from "@/models/clip-view";
import type { ModelCallResult } from "@/models/model";
import type { Item, Sequence } from "@/models/sequence";
import {
  type AudioSource,
  type Sources,
  secondsOf,
  sourceIdOf,
} from "@/models/sources";

/** Samples at their rate: what a sound is made of. */
export interface Samples {
  channels: readonly Float32Array[];
  rate: number;
}

/** What makes a clip's sound edited and heard: audio.js's engine in the page, a stand-in in a test. */
export interface ClipEngine {
  /** Plays an edit being made, until `null`: the sound with it, `script` giving it. */
  audition: (
    heard: WaveformAudition | null,
    script: (edit: WaveformEdit | null) => string
  ) => void;
  remove: () => void;
  /** What a script of the engine comes to; `null` when it made nothing. */
  render: (script: string) => Promise<Samples | null>;
  /** Plays the moment at `time` of `sound` while it is held, until `null`. */
  scrub: (time: number | null, details: ScrubDetails, sound: Samples) => void;
}

/** audio.js's engine, its elements kept in `into`; `null` where their build is not served. */
export async function createAudioJsEngine(
  into: Element
): Promise<ClipEngine | null> {
  if (!(await loadEngine())) {
    return null;
  }
  let draft: ReturnType<typeof createAudition> | undefined;
  let drafted: Element | undefined;
  let scriptOf: (edit: WaveformEdit | null) => string = () => "";
  const voice = createScrub();
  return {
    audition: (heard, script) => {
      if (!heard) {
        draft?.stop();
        return;
      }
      scriptOf = script;
      if (!draft) {
        const element = soundOf(into, script(null));
        drafted = element;
        draft = createAudition(
          element as unknown as Parameters<typeof createAudition>[0],
          (edit) => scriptOf(edit)
        );
      }
      draft.play(heard);
    },
    remove: () => {
      voice.remove();
      draft?.stop();
      drafted?.remove();
    },
    render: async (script) => {
      const audio = await render(into, script);
      return audio
        ? {
            channels: audio.channels,
            rate: (audio.channels[0]?.length ?? 0) / audio.duration,
          }
        : null;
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

/** What the editor's waveform draws of the clip shown, in seconds of its sound. */
export interface ClipSound extends Samples {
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
  /** The tempo its beats are counted at. */
  tempo: number;
  /** The stretch the clip plays. */
  window: readonly [number, number];
}

/** How the editor's waveform draws the sound at first: its wave, as the transport's does. */
const FIRST_LOOK: Look = {
  frameLook: FRAME_LOOK,
  frequencyScale: "log",
  spectrogramLook: SPECTROGRAM_LOOK,
  view: "wave",
  waveLook: WAVE_LOOK,
};

/** Beats in a bar of the arrangement's meter. */
const BAR = 4;

/** A sound as a script of the engine, the same for the same samples: a WAV of them at an address of the page. */
const scripts = new WeakMap<readonly Float32Array[], string>();
const baseOf = (source: AudioSource) => {
  if (source.base) {
    return source.base;
  }
  const known = scripts.get(source.channels);
  if (known) {
    return known;
  }
  const url = URL.createObjectURL(wavOf([...source.channels], source.rate));
  const script = `audio('${url}')`;
  scripts.set(source.channels, script);
  return script;
};

/** What the engine finds in samples, once for each. */
const found = new WeakMap<
  readonly Float32Array[],
  ReturnType<typeof listened>
>();
const listenedTo = ({ channels, rate }: AudioSource) => {
  const known = found.get(channels);
  if (known) {
    return known;
  }
  const heard = listened(channels, rate, channels[0]?.length ?? 0);
  found.set(channels, heard);
  return heard;
};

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
const durationOf = ({ channels, rate }: AudioSource) =>
  (channels[0]?.length ?? 0) / rate;

/**
 * What edits the sound of the audio clip shown in the clip view, as the
 * transport's waveform edits its sound: each edit the waveform asks is made by
 * the engine over the sound as it was first (`base`, with every edit so far),
 * and written to the clip's own copy of its source with its edges on the same
 * moments of the sound, one step of the arrangement's undo. A cue put or
 * taken off by hand changes no sample. The marks of an edit, the stretch
 * heard while one is made and the moment scrubbed are the transport's.
 */
export function createClipEditor(options: {
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  clipView: ClipView;
  sequence: Sequence;
  sources: Sources;
}) {
  const { clipView, sequence, sources } = options;
  const batch = options.batch ?? (<T>(run: () => T) => run());
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  let engine: ClipEngine | null = null;
  let making = false;
  /** What was copied, as a script of the sound it was copied from. */
  let copied = "";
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

  /** The audio clip shown and the sound it plays; none for another clip. */
  const shown = (): { clip: Item; source: AudioSource } | undefined => {
    const clip = clipView.shown();
    const source =
      clip && !clip.parts ? sources.source(sourceIdOf(clip)) : undefined;
    return clip && source?.kind === "audio" ? { clip, source } : undefined;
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
  const scriptOf = (source: AudioSource, more: readonly MadeEdit[] = []) =>
    edited(baseOf(source), [...(source.edits ?? []), ...more], null);

  const ask = async (
    edit: WaveformEdit,
    by: string
  ): Promise<ModelCallResult> => {
    const now = shown();
    if (!now) {
      return { error: "The clip view shows no sound to edit.", ok: false };
    }
    const { clip, source } = now;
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
          "A sound is edited by audio.js's engine, which this page does not serve: `bun run audiojs:build`.",
        ok: false,
      };
    }
    if (edit.type === "paste" && !copied) {
      return { error: "Nothing was copied to paste.", ok: false };
    }
    return await make(engine, clip, source, edit, by);
  };

  /** Has the engine make `edit` over the sound, then writes it if the sound is still the one it was of. */
  const make = async (
    using: ClipEngine,
    clip: Item,
    source: AudioSource,
    edit: WaveformEdit,
    by: string
  ): Promise<ModelCallResult> => {
    const made: MadeEdit =
      edit.type === "paste" ? { ...edit, sound: copied } : edit;
    const edits = [...(source.edits ?? []), made];
    const base = baseOf(source);
    making = true;
    tell();
    const samples = await using
      .render(edited(base, edits, null))
      .catch(() => null);
    making = false;
    tell();
    if (!samples) {
      return { error: "The engine made nothing of that edit.", ok: false };
    }
    // Another clip, or the sound changed meanwhile: the edit was of a sound no longer there.
    const still = shown();
    if (still?.clip.id !== clip.id || still.source !== source) {
      return {
        error: "The sound changed while the edit was made: ask it again.",
        ok: false,
      };
    }
    const done = commit(
      clip,
      source,
      {
        base,
        channels: samples.channels,
        cues: markersAfter(source.cues ?? [], edit, durationOf(source)),
        edits,
        rate: samples.rate,
      },
      edit,
      by
    );
    if (done.ok) {
      const before = listenedTo(source);
      guides.mark(edit, by, before);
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
      const edits = (source.edits ?? []) as readonly MadeEdit[];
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
        rate: source.rate,
        tempo: source.tempo,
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

  let look = FIRST_LOOK;

  const stops = [
    clipView.subscribe(() => {
      clearMarks();
      tell();
    }),
    sources.subscribe((change) => {
      if (change.type === "commit") {
        clearMarks();
      }
      tell();
    }),
  ];

  return {
    /** Takes an edit the waveform asks, by `by` (an agent, a key, a pointer): made, then written in one step. */
    ask,
    /** Plays an edit being made, until `null`. */
    audition: (heard: WaveformAudition | null) => {
      const now = shown();
      if (engine && now) {
        engine.audition(heard, (edit) =>
          scriptOf(now.source, edit ? [edit] : [])
        );
      } else if (engine) {
        engine.audition(null, () => "");
      }
    },
    /** Uses `next` to make and hear the edits: `null` where none is served. */
    connect: (next: ClipEngine | null) => {
      engine?.remove();
      engine = next;
      tell();
    },
    /** Keeps what was copied of the sound shown, as it sounds now, for the pastes to come. */
    copied: (clip: WaveformClip | null) => {
      const now = shown();
      copied = clip && now ? clipOf(clip, scriptOf(now.source)) : "";
    },
    destroy: () => {
      for (const stop of stops) {
        stop();
      }
      engine?.remove();
    },
    /** Whether an engine edits the sound here. */
    editable: () => engine !== null,
    /** How the waveform draws the sound: its view, and the look of each. */
    look: () => look,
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
    /** Draws the sound another way: a view, or a look, as the waveform's menu or an agent asks. */
    turn: (next: Partial<Look>) => {
      look = { ...look, ...next };
      tell();
    },
    /** The marks of the last edit an agent made, over the sound. */
    guides,
    /** Whether an edit is being made. */
    making: () => making,
    /** Plays the moment at `time` of the sound shown, until `null`. */
    scrub: (time: number | null, details: ScrubDetails) => {
      const now = shown();
      if (engine && now) {
        engine.scrub(time, details, now.source);
      }
    },
    /** What the waveform draws: the clip shown's sound, its cues, its silences and its gain line, and the stretch it plays. */
    sound,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type ClipEditor = ReturnType<typeof createClipEditor>;
