import type { TimelineTempoChange } from "@/registry/primitives/timeline/meter";
import type { Meter } from "../meter";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { Edit, Item, Sequence } from "../sequence";
import {
  type AudioSource,
  lengthOf,
  type NoteShown,
  playsNotes,
  type Sources,
} from "../sources";
import type { Takes } from "../takes";
import type { Track, Tracks } from "../tracks";
import type { Transport } from "../transport";
import {
  createNotePasses,
  type NotePass,
  type NotePasses,
  type PlayedNote,
} from "./note-passes";
import { LEAST, passFrom } from "./passes";
import {
  createSoundPasses,
  type SoundPass,
  type SoundPasses,
} from "./sound-passes";

/** Samples coming in, a channel each: what an input gives as it records. */
export interface RecordStream {
  /** How late its samples come after the sound reached it, in seconds: what the input knows of itself, a microphone's latency. A take is placed that much earlier. */
  latency?: number;
  /** Hears each block of samples as it comes, a channel each. */
  listen: (block: (channels: readonly Float32Array[]) => void) => void;
  /** Samples a second. */
  rate: number;
  stop: () => void;
}

/** Where a recording's sound comes from: the microphone in a page, a sound made in code in a test. */
export interface RecordInput {
  start: () => Promise<RecordStream>;
}

/** A key of an instrument pressed (`on`) or let go, as a recording hears it. */
export interface NoteEvent {
  on: boolean;
  /** Its MIDI pitch: 60 is middle C. */
  pitch: number;
  /** How hard, above 0 and up to 1. */
  velocity: number;
}

/** Notes coming in as they are played. */
export interface NoteStream {
  /** Hears each key pressed and let go, as it comes. */
  listen: (note: (event: NoteEvent) => void) => void;
  stop: () => void;
}

/** Where a recording's notes come from: the page's MIDI devices, notes made in code in a test. */
export interface NoteInput {
  start: () => Promise<NoteStream>;
}

/** The notes being recorded, as they come: what a view draws over the lanes of the MIDI tracks they go into. */
export interface LiveNotes {
  /** Where the pass starts, in beats. */
  at: number;
  /** Beats it has come so far. */
  length: number;
  /** The notes played so far, from `at`: one held lasts until now. */
  notes: readonly NoteShown[];
  /** The ids of the tracks they go into. */
  tracks: readonly string[];
}

/** The take being recorded, as it comes: what a view draws over the lanes of the tracks it goes into. */
export interface LiveTake {
  /** Where it starts, in beats. */
  at: number;
  /** Its samples so far, a channel each; those past `length` have not come. */
  channels: readonly Float32Array[];
  /** How many samples have come. */
  length: number;
  /** How many samples a beat holds, on average once the tempo changed in it. */
  rate: number;
  /** The ids of the tracks it goes into. */
  tracks: readonly string[];
}

/** What a recording is doing: nothing (`idle`), its inputs starting, the count-in going on, waiting for the punch in or the loop's next turn, or taking its takes. */
export type RecordingPhase =
  | "idle"
  | "starting"
  | "counting"
  | "waiting"
  | "recording";

/**
 * The phase of a recording from what it holds: whether it was asked, whether
 * the transport counts in, and each input placed, taking or still waiting for
 * its take to begin. Pure.
 */
export function phaseOf(at: {
  counting: boolean;
  inputs: readonly ("taking" | "waiting")[];
  recording: boolean;
}): RecordingPhase {
  if (!at.recording) {
    return "idle";
  }
  if (at.counting) {
    return "counting";
  }
  if (at.inputs.length === 0) {
    return "starting";
  }
  return at.inputs.includes("taking") ? "recording" : "waiting";
}

/** Whether a recording in this phase was asked and has not begun to take: what makes a record button blink. */
export const waitsToBegin = (phase: RecordingPhase) =>
  phase === "starting" || phase === "counting" || phase === "waiting";

/** What a recording is doing, as its listeners and an agent read it. */
export interface RecordingState {
  /** Why the last recording could not start: the input refused. */
  error?: string;
  /** The latency of the last input started, in seconds, as it told it. */
  inputLatency?: number;
  /** Milliseconds a take of sound is placed earlier than its input's latency says, for what the input does not tell; later when below 0. */
  offset: number;
  /** Whether the notes played go into the MIDI clips they are played over, added to their notes, and not into takes of their own. @default false */
  overdub?: boolean;
  /** The takes written by the recording going on, or the last one. */
  passes: number;
  /** What it is doing: idle, its inputs starting, counting in, waiting for the punch in, or recording. */
  phase: RecordingPhase;
  /** The grid, in beats, the notes played start on as they are written, each as long as it was held: 0 for none. @default 0 */
  quantize?: number;
  recording: boolean;
}

export interface Recording {
  readonly agent: AgentFace;
  readonly confirm?: string;
  destroy: () => void;
  get: () => RecordingState;
  readonly id: string;
  readonly label: string;
  /** The notes being recorded into the armed MIDI tracks, `null` when none are: a new object as they come. */
  notes: () => LiveNotes | null;
  /**
   * Records into the tracks armed: plays the transport if it is stopped, and
   * takes the input's sound into the audio tracks and, with a note input, the
   * notes played into the MIDI tracks, from the position, or from the loop's
   * start with punch in, until `stop`, the transport stopped, or the loop's
   * end with punch out. Each pass, its end or a turn of the loop, is a take
   * of each track, one step. While recording, it stops.
   */
  record: (origin?: ChangeOrigin) => ModelCallResult;
  /** Places the takes of sound `ms` milliseconds earlier than their input's latency says, later below 0: from the next recording on. */
  setOffset: (ms: number, origin?: ChangeOrigin) => ModelCallResult;
  /** Adds the notes played to the MIDI clips they are played over, in place of takes of their own: the notes over none still make a take. */
  setOverdub: (on: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Starts the notes played on a grid of `step` beats as they are written (a 16th is 0.25), each as long as it was held; 0 for none. */
  setQuantize: (step: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Stops recording, the transport playing on: the take so far is written. */
  stop: (origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** The take being recorded, `null` when none is: the same object until more comes. */
  take: () => LiveTake | null;
}

/** How far a take's offset goes either way, in milliseconds. */
export const MAX_OFFSET = 500;
/** The widest grid a recording quantizes the notes to, in beats: a bar of 4/4. */
const MAX_QUANTIZE = 4;

/** Notes started on the grid `step`, each as long as it was held, kept between `at` and `end`; as played with no step. */
export function quantized(
  notes: readonly PlayedNote[],
  step: number,
  at: number,
  end: number
): readonly PlayedNote[] {
  if (step <= 0) {
    return notes;
  }
  return notes.map((note) => {
    const start = Math.max(
      at,
      Math.min(Math.round(note.start / step) * step, end - LEAST)
    );
    return { ...note, end: start + note.end - note.start, start };
  });
}

/**
 * Notes over no clip, in the gaps between the clips starting at `starts`: a
 * take each, from its first note to the end of the pass, or of its last note
 * when that is later, cut where the next clip starts, so it covers none.
 */
export function gapsOf(
  notes: readonly PlayedNote[],
  starts: readonly number[],
  end: number
): { at: number; end: number; notes: PlayedNote[] }[] {
  const gaps: {
    at: number;
    end: number;
    limit: number;
    notes: PlayedNote[];
  }[] = [];
  for (const note of [...notes].sort((a, b) => a.start - b.start)) {
    const last = gaps.at(-1);
    if (last && note.start < last.limit) {
      last.notes.push(note);
      last.end = Math.min(last.limit, Math.max(last.end, note.end));
      continue;
    }
    const limit = Math.min(
      ...starts.filter((start) => start > note.start + LEAST)
    );
    gaps.push({
      at: note.start,
      end: Math.min(limit, Math.max(end, note.end)),
      limit,
      notes: [note],
    });
  }
  return gaps.map(({ limit: _, ...gap }) => gap);
}

/** Where a beat of the arrangement falls in a clip's source, round the loop `loop` it plays. */
function placeInSource(
  clip: Item,
  beat: number,
  loop: readonly [number, number] | undefined
) {
  const at = (clip.offset ?? 0) + beat - clip.start;
  if (!loop || at < loop[1] || loop[1] <= loop[0]) {
    return at;
  }
  return loop[0] + ((at - loop[0]) % (loop[1] - loop[0]));
}

/**
 * What an input of a recording is doing: starting, started and heard by no
 * one until the count-in ends, or giving what its passes take.
 */
type InputPhase<Stream, Passes> =
  | { kind: "starting" }
  | { kind: "ready"; stream: Stream }
  | { kind: "taking"; passes: Passes };

/** A recording of notes going on, from when it is asked until it ends. */
interface NoteRun {
  /** Where it takes from: where it was asked, or where the transport was moved to since, for an input that takes nothing yet. */
  from: number;
  /** What its note input is doing: none when it records no notes. */
  notes?: InputPhase<NoteStream, NotePasses>;
  origin: ChangeOrigin;
  /** Whether it started the transport: an input that refuses stops it then. */
  started: boolean;
}

/** A recording into an arrangement going on: its sound, its notes, or both. */
interface Run extends NoteRun {
  /** The passes of notes closed, for the next step written: a turn of the loop's sound writes them with it. */
  closed: NotePass[];
  /** The tracks its sound goes into, and those its notes do. */
  into: { notes: readonly Track[]; sound: readonly Track[] };
  /** What its sound input is doing: none when it records no sound. */
  sound?: InputPhase<RecordStream, SoundPasses>;
}

/** The passes an input gives what it hears to, once it does. */
const passesOf = <Passes>(input: InputPhase<unknown, Passes> | undefined) =>
  input?.kind === "taking" ? input.passes : undefined;

/** Lets go of an input started that no pass takes yet. */
const letGo = (
  input: InputPhase<{ stop: () => void }, unknown> | undefined
) => {
  if (input?.kind === "ready") {
    input.stream.stop();
  }
};

/** Each input that gives something, as `phaseOf` takes it: taking, or waiting for the punch in. */
const inputsOf = (
  ...inputs: (
    | InputPhase<unknown, Pick<NotePasses | SoundPasses, "open">>
    | undefined
  )[]
) =>
  inputs.flatMap<"taking" | "waiting">((input) => {
    const passes = passesOf(input);
    return passes ? [passes.open() ? "taking" : "waiting"] : [];
  });

/**
 * Starts an input for a recording: `ready` takes its stream, `refused` hears
 * why it gave none. One that starts once the recording is over, as `goes`
 * says, is let go of.
 */
async function startInput<Stream extends { stop: () => void }>(
  input: { start: () => Promise<Stream> },
  on: {
    goes: () => boolean;
    ready: (stream: Stream) => void;
    refused: (error: string) => void;
  }
) {
  let stream: Stream;
  try {
    stream = await input.start();
  } catch (error) {
    if (on.goes()) {
      on.refused(error instanceof Error ? error.message : String(error));
    }
    return;
  }
  if (on.goes()) {
    on.ready(stream);
  } else {
    stream.stop();
  }
}

/** The song's tempo changes when it has no meter: none. */
const STEADY: readonly TimelineTempoChange[] = [];

/** Milliseconds as an agent reads them, to the tenth: `12.5 ms`. */
const millis = (ms: number) => `${Math.round(ms * 10) / 10} ms`;

/**
 * Recording into an arrangement's tracks, with no framework and no DOM: an
 * input's sound and the notes played written as takes. A take of sound is
 * placed by its samples, not by the clock: its start is where the recording
 * was asked, the moment the input took to start silent, its samples placed
 * as early as the input's latency and the offset say (the transport's
 * position is what is heard: an engine plays ahead of it by its output's
 * latency), and a turn of the loop comes when as many samples came as the
 * loop lasts. Notes are placed by the transport's clock, as played, and their
 * turn of the loop is the clock going back. Each take is a source of its own
 * (audio at the transport's tempo, or MIDI), a take lane of each track armed
 * holding a clip of it, comped onto the track's lane, in one step of undo
 * with the other takes of its turn.
 *
 * A take is laid where the transport was all along: moved, it ends a take
 * where it had come and starts another where it goes; its loop or its punch
 * changed, the take going on ends by them; its tempo changed, the take goes
 * through the change. A person's button and key and an agent ask the same.
 */
export function createRecording(options: {
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  /** The song's tempo changes: a take recorded through them takes them, so its beats are the song's. */
  meter?: Pick<Meter, "get"> & Partial<Pick<Meter, "subscribe">>;
  /** Makes the arrangement last until a place, which a take that goes past its end asks, in the step that writes it: `lengthenTo` a meter. */
  lengthen?: (end: number, origin: ChangeOrigin) => void;
  confirm?: string;
  id?: string;
  input: RecordInput;
  label?: string;
  /** Where the notes of the armed MIDI tracks come from: without it, a MIDI track records nothing. */
  notes?: NoteInput;
  sequence: Sequence;
  sources: Sources;
  takes: Takes;
  tracks: Tracks;
  transport: Transport;
}): Recording {
  const { input, sequence, sources, takes, tracks, transport } = options;
  const batch = options.batch ?? (<T>(step: () => T) => step());
  const listeners = new Set<(change: ModelChange) => void>();
  let state: RecordingState = {
    offset: 0,
    overdub: false,
    passes: 0,
    phase: "idle",
    quantize: 0,
    recording: false,
  };
  /** The recording going on, none when it is idle: a new one each time, so an input that starts once it is over is let go of. */
  let run: Run | undefined;
  let live: LiveTake | null = null;
  let liveNotes: LiveNotes | null = null;

  /** The phase from what it holds now: the transport, and each input that gives something. */
  const phaseNow = () =>
    phaseOf({
      counting: transport.state().counting,
      inputs: inputsOf(run?.sound, run?.notes),
      recording: run !== undefined,
    });

  const emit = (origin: ChangeOrigin, reason: string, gesture = false) => {
    const previous = state;
    const phase = phaseNow();
    const recording = run !== undefined;
    if (phase !== state.phase || recording !== state.recording) {
      state = { ...state, phase, recording };
    }
    const change: ModelChange = {
      gesture,
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      type: "change",
      value: state,
    };
    for (const listener of listeners) {
      listener(change);
    }
  };

  const armed = () =>
    tracks
      .get()
      .filter((track) => track.armed && (track.kind ?? "audio") === "audio");
  /** The armed MIDI tracks, when the recording has notes to hear. */
  const armedMidi = () =>
    options.notes
      ? tracks.get().filter((track) => track.armed && playsNotes(track.kind))
      : [];

  /** The song's tempi now, a tempo being dragged included. */
  const tempi = () => ({
    bpm: transport.tempo.get() as number,
    changes: options.meter?.get().tempi ?? STEADY,
  });

  /** A source id no source has. */
  const freeId = () => {
    let count = sources.get().length + 1;
    while (sources.source(`take-${count}`)) {
      count += 1;
    }
    return `take-${count}`;
  };

  /** Writes a sound that starts at `at` as a take of each track it goes into. */
  const writeSound = (
    heard: AudioSource,
    at: number,
    { into, origin }: Run
  ) => {
    const told = { ...origin, reason: "record" };
    const beats = lengthOf(heard);
    sources.add(heard, told);
    const made = takes.insert(
      into.sound.map((track) => track.id),
      told,
      false
    );
    const ids = (made.ok ? made.ids : []) as readonly string[];
    sequence.edit(
      ids.map((lane, index) => ({
        item: {
          lane,
          length: beats,
          name: `${into.sound[index]?.name ?? "Take"} take`,
          source: heard.id,
          start: at,
        },
        type: "add" as const,
      })),
      told
    );
    for (const lane of ids) {
      takes.comp(lane, at, at + beats, told);
    }
  };

  /**
   * Adds the notes of a pass to the MIDI clips of each track they are played
   * over, a clip another plays the source of made its own first; returns the
   * notes over no clip, by track.
   */
  const overdub = (notes: readonly PlayedNote[], { into, origin }: Run) => {
    const told = { ...origin, reason: "record" };
    return into.notes.map((track) => {
      const clips = sequence
        .get()
        .filter(
          (item) =>
            item.lane === track.id &&
            !item.parts &&
            sources.kindOf(item) === "midi"
        );
      const over = (note: PlayedNote) =>
        clips.find(
          (clip) =>
            clip.start <= note.start + LEAST &&
            note.start < clip.start + clip.length - LEAST
        );
      for (const clip of clips) {
        const played = notes.filter((note) => over(note) === clip);
        if (played.length === 0) {
          continue;
        }
        const owned = sources.own(clip.id, told);
        const id = owned.source ?? clip.source;
        const own = sources.source(id);
        if (own?.kind !== "midi") {
          continue;
        }
        const loop = sources.loopOf(clip);
        const added = played.map((note, index) => ({
          id: `${id}-${own.notes.length + index}-${Math.round(note.start * 1000)}`,
          lane: String(note.pitch),
          length: note.end - note.start,
          start: placeInSource(clip, note.start, loop),
          velocity: note.velocity,
        }));
        sources.setNotes(id as string, [...own.notes, ...added], told);
      }
      return { notes: notes.filter((note) => !over(note)), track };
    });
  };

  /** Writes a pass of notes, quantized: into the clips they are played over with overdub, as a take of each MIDI track otherwise, or for the notes over no clip. */
  const writeNotes = (pass: NotePass, which: Run) => {
    const notes = quantized(pass.notes, state.quantize ?? 0, pass.at, pass.end);
    if (!state.overdub) {
      writeTake({ ...pass, notes }, which.into.notes, which.origin);
      return;
    }
    for (const left of overdub(notes, which)) {
      const starts = sequence
        .get()
        .filter((item) => item.lane === left.track.id)
        .map((item) => item.start);
      for (const gap of gapsOf(left.notes, starts, pass.end)) {
        writeTake(gap, [left.track], which.origin);
      }
    }
  };

  /** Writes a pass of notes as a take of each MIDI track `into`: a source of its notes, a clip of it on a take lane, comped. */
  const writeTake = (
    { at, end, notes }: NotePass,
    into: readonly Track[],
    origin: ChangeOrigin
  ) => {
    const id = freeId();
    const told = { ...origin, reason: "record" };
    sources.add(
      {
        id,
        kind: "midi",
        length: end - at,
        notes: notes.map((note, index) => ({
          id: `${id}-${index}`,
          lane: String(note.pitch),
          length: note.end - note.start,
          start: note.start - at,
          velocity: note.velocity,
        })),
      },
      told
    );
    const made = takes.insert(
      into.map((track) => track.id),
      told,
      false
    );
    const ids = (made.ok ? made.ids : []) as readonly string[];
    sequence.edit(
      ids.map((lane, index) => ({
        item: {
          lane,
          length: end - at,
          name: `${into[index]?.name ?? "Take"} take`,
          source: id,
          start: at,
        },
        type: "add" as const,
      })),
      told
    );
    for (const lane of ids) {
      takes.comp(lane, at, end, told);
    }
  };

  /** Writes a pass of sound, when one came, and the passes of notes closed as takes, one step. */
  const write = (which: Run, taken?: SoundPass) => {
    const passes = which.closed.splice(0);
    const heard = taken && { ...taken.sound, id: freeId() };
    const at = taken?.at ?? 0;
    // Its beats through the song's tempo changes, as it was heard.
    const beats = heard ? lengthOf(heard) : 0;
    if (beats < LEAST && passes.length === 0) {
      return;
    }
    batch(() => {
      // Past the arrangement's end, it lasts until the end of what is written first.
      const end = Math.max(at + beats, ...passes.map((pass) => pass.end));
      if (end > sequence.length()) {
        options.lengthen?.(end, { ...which.origin, reason: "record" });
      }
      if (heard && beats >= LEAST) {
        writeSound(heard, at, which);
      }
      for (const pass of passes) {
        writeNotes(pass, which);
      }
    });
    state = { ...state, passes: state.passes + 1 };
  };

  /** The take as a view draws it: a new object, so a view that compares it sees the change. */
  const publish = () => {
    const take = passesOf(run?.sound)?.live();
    live =
      take && run
        ? { ...take, tracks: run.into.sound.map((track) => track.id) }
        : null;
  };

  /** The notes as a view draws them: a new object, so a view that compares them sees the change. */
  const publishNotes = () => {
    const notes = passesOf(run?.notes)?.live();
    liveNotes =
      notes && run
        ? { ...notes, tracks: run.into.notes.map((track) => track.id) }
        : null;
  };

  /** Ends the recording: the passes so far written, the inputs stopped. */
  const finish = (origin: ChangeOrigin) => {
    const ended = run;
    if (!ended) {
      return;
    }
    run = undefined;
    passesOf(ended.notes)?.finish();
    write(ended, passesOf(ended.sound)?.finish());
    letGo(ended.notes);
    letGo(ended.sound);
    live = null;
    liveNotes = null;
    emit(origin, "stop");
    // The transport plays on, to the arrangement's end: no longer endless.
    transport.stopAtEnd(origin);
  };

  /** An input refused: the recording ends, and the transport it started stops; one that played before plays on, to the arrangement's end. */
  const refused = ({ origin, started }: Run, error: string) => {
    finish(origin);
    state = { ...state, error };
    emit(origin, "error");
    if (started) {
      transport.stop(origin);
    }
  };

  /** Takes the sound of a stream from now on, as the transport plays. */
  const takeSound = (which: Run, stream: RecordStream) => {
    const passes = createSoundPasses(
      transport,
      stream,
      {
        from: passFrom(transport, which.from),
        offset: state.offset / 1000,
        tempi,
      },
      {
        changed: () => {
          publish();
          emit({}, "take", true);
        },
        closed: (pass) => {
          // The notes' pass of this turn closed, written with it.
          passesOf(which.notes)?.advance();
          write(which, pass);
        },
        ended: () => finish(which.origin),
      }
    );
    which.sound = { kind: "taking", passes };
    publish();
    emit(which.origin, "take", true);
  };

  /** Takes the notes of a stream from now on, as the transport plays: a key played during a count-in is not taken. */
  const takeNotes = (which: Run, stream: NoteStream) => {
    const passes = createNotePasses(
      transport,
      stream,
      { from: passFrom(transport, which.from) },
      {
        changed: () => {
          publishNotes();
          emit({}, "take", true);
        },
        closed: (pass) => which.closed.push(pass),
        // Punched out: the sound comes to it later, and ends the recording.
        ended: () => {
          if (!passesOf(which.sound)) {
            finish(which.origin);
          }
        },
        // The sound's pass writes them with it, unless it was closed first.
        turned: () => {
          if (!passesOf(which.sound)?.owes()) {
            write(which);
          }
        },
      }
    );
    which.notes = { kind: "taking", passes };
    passes.advance();
    if (run === which) {
      publishNotes();
      emit(which.origin, "take", true);
    }
  };

  const stop: Recording["stop"] = (origin = {}) => {
    if (!run) {
      return { error: "Nothing is being recorded.", ok: false };
    }
    finish(origin);
    // Stopped during its count-in, the transport plays nothing.
    if (transport.state().counting) {
      transport.stop(origin);
    }
    return { ok: true, passes: state.passes };
  };

  const setOffset: Recording["setOffset"] = (ms, origin = {}) => {
    if (!(typeof ms === "number" && Math.abs(ms) <= MAX_OFFSET)) {
      return {
        error: `The offset is a number of milliseconds from -${MAX_OFFSET} to ${MAX_OFFSET}: earlier above 0, later below. ${String(ms)} is not.`,
        ok: false,
      };
    }
    if (ms !== state.offset) {
      state = { ...state, offset: ms };
      emit(origin, "offset");
    }
    return { offset: millis(ms), ok: true };
  };

  const setOverdub: Recording["setOverdub"] = (on, origin = {}) => {
    if (typeof on !== "boolean") {
      return {
        error: `Overdub is on (true) or off (false). ${String(on)} is not.`,
        ok: false,
      };
    }
    if (on !== (state.overdub === true)) {
      state = { ...state, overdub: on };
      emit(origin, "overdub");
    }
    return { ok: true, overdub: on };
  };

  const setQuantize: Recording["setQuantize"] = (step, origin = {}) => {
    if (!(typeof step === "number" && step >= 0 && step <= MAX_QUANTIZE)) {
      return {
        error: `The grid notes are recorded on is a number of beats from 0 (none) to ${MAX_QUANTIZE}: 0.25 for 16ths. ${String(step)} is not.`,
        ok: false,
      };
    }
    if (step !== (state.quantize ?? 0)) {
      state = { ...state, quantize: step };
      emit(origin, "quantize");
    }
    return { ok: true, quantize: step };
  };

  const record: Recording["record"] = (origin = {}) => {
    if (run) {
      return stop(origin);
    }
    const into = { notes: armedMidi(), sound: armed() };
    if (into.sound.length + into.notes.length === 0) {
      return {
        error: options.notes
          ? "No track is armed: arm an audio or a MIDI track to record into it."
          : "No audio track is armed: arm one to record into it (a MIDI track records nothing here).",
        ok: false,
      };
    }
    const { counting, playing } = transport.state();
    const asked: Run = {
      closed: [],
      from: transport.beat(),
      into,
      notes: into.notes.length > 0 ? { kind: "starting" } : undefined,
      origin,
      sound: into.sound.length > 0 ? { kind: "starting" } : undefined,
      started: !(counting || playing),
    };
    run = asked;
    state = {
      offset: state.offset,
      overdub: state.overdub,
      passes: 0,
      phase: state.phase,
      quantize: state.quantize,
      recording: state.recording,
    };
    emit(origin, "record");
    // It records on past the arrangement's end, after the count-in when it is on.
    transport.play(origin, { countIn: true, endless: true });
    // Started during the count-in, an input is heard by no one until it ends.
    const goes = () => run === asked;
    if (asked.sound) {
      startInput(input, {
        goes,
        ready: (stream) => {
          state = { ...state, inputLatency: stream.latency ?? 0 };
          if (transport.state().counting) {
            asked.sound = { kind: "ready", stream };
          } else {
            takeSound(asked, stream);
          }
        },
        refused: (error) => refused(asked, `The input did not start: ${error}`),
      }).catch(() => undefined);
    }
    if (asked.notes && options.notes) {
      startInput(options.notes, {
        goes,
        ready: (stream) => {
          if (transport.state().counting) {
            asked.notes = { kind: "ready", stream };
          } else {
            takeNotes(asked, stream);
          }
        },
        refused: (error) =>
          refused(asked, `The MIDI input did not start: ${error}`),
      }).catch(() => undefined);
    }
    return {
      ok: true,
      recording: true,
      tracks: tracks
        .get()
        .filter(
          (track) => into.sound.includes(track) || into.notes.includes(track)
        )
        .map((track) => track.name),
    };
  };

  /** Follows the transport as it is moved, its loop changed or its count-in ended; stopped, the recording stops with it. */
  const follow = (going: Run, sought: boolean) => {
    const { counting, playing } = transport.state();
    if (!(counting || playing)) {
      stop({ reason: "transport", source: "programmatic" });
      return;
    }
    if (sought) {
      going.from = transport.playedFrom();
    }
    passesOf(going.sound)?.follow(sought);
    passesOf(going.notes)?.follow(sought);
    // The count-in over, what waited for it is taken, before the phase is told.
    if (playing && going.sound?.kind === "ready") {
      takeSound(going, going.sound.stream);
    }
    if (playing && going.notes?.kind === "ready") {
      takeNotes(going, going.notes.stream);
    }
    if (phaseNow() !== state.phase) {
      emit({ source: "programmatic" }, "phase");
    }
  };
  /** The song's tempi changed, which moves the transport nowhere. */
  const retime = ({ type }: ModelChange) => {
    if (type === "change") {
      passesOf(run?.sound)?.follow(false);
    }
  };
  const stops = [
    // Each change is told twice, as it is made and committed. A seek changes nothing in the state.
    transport.subscribe(({ previous, type, value }) => {
      if (run && type === "commit") {
        follow(run, value === previous);
      }
    }),
    transport.tempo.subscribe(retime),
    options.meter?.subscribe?.(retime),
  ];

  return {
    agent: {
      actions: ["record", "stop", "offset", "overdub", "quantize"],
      call: (action, args, origin) => {
        if (action === "record") {
          return record(origin);
        }
        if (action === "offset") {
          return setOffset(args[0] as number, origin);
        }
        if (action === "overdub") {
          return setOverdub(args[0], origin);
        }
        if (action === "quantize") {
          return setQuantize(args[0], origin);
        }
        return action === "stop"
          ? stop(origin)
          : { error: `The recording has no ${action}.`, ok: false };
      },
      component: "recording",
      read: () => ({
        armed: tracks
          .get()
          .filter(
            (track) => armed().includes(track) || armedMidi().includes(track)
          )
          .map((track) => track.name),
        ...(state.inputLatency === undefined
          ? {}
          : { inputLatency: millis(state.inputLatency * 1000) }),
        offset: millis(state.offset),
        overdub: state.overdub === true,
        passes: state.passes,
        quantize: state.quantize ?? 0,
        recording: state.recording,
        ...(state.recording ? { phase: state.phase } : {}),
        ...(live
          ? {
              take: {
                at: transport.nameOf(live.at),
                beats: Math.round((live.length / live.rate) * 1000) / 1000,
              },
            }
          : {}),
        ...(liveNotes
          ? {
              notes: {
                at: transport.nameOf(liveNotes.at),
                beats: Math.round(liveNotes.length * 1000) / 1000,
                played: liveNotes.notes.length,
              },
            }
          : {}),
        ...(state.error ? { error: state.error } : {}),
      }),
    },
    confirm: options.confirm,
    destroy: () => {
      stop();
      for (const each of stops) {
        each?.();
      }
    },
    get: () => state,
    id: options.id ?? "recording",
    label: options.label ?? "Recording",
    notes: () => liveNotes,
    record,
    setOffset,
    setOverdub,
    setQuantize,
    stop,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    take: () => live,
  };
}

/** What records the notes played into a sequence of notes: a recording with no sound and no takes. */
export type NoteRecording = Pick<
  Recording,
  | "agent"
  | "confirm"
  | "destroy"
  | "get"
  | "id"
  | "label"
  | "notes"
  | "record"
  | "stop"
  | "subscribe"
>;

/**
 * Recording the notes played into a sequence of notes, a piano roll's, with
 * no framework and no DOM: from where the transport is (from the start when
 * it is at its end), or the punch in, after the count-in when it is on, until
 * a stop, the transport stopping or coming to its end, or the punch out.
 * Placed by the transport's clock, as played, in passes as `createRecording`
 * takes them: each pass, its end, a turn of the loop or a move of the
 * transport, is written into the sequence as one edit, its notes added to
 * those there (an overdub), so one step of undo each. A note the sequence has no row for, or past its end, is
 * left out; `editsOf` writes a pass otherwise, as a drum machine puts each hit
 * on its nearest step, and with `hits` each press is taken alone, its let go
 * not waited for. A person's button and key and an agent ask the same.
 */
export function createNoteRecording(options: {
  confirm?: string;
  /** The edits a pass makes: by default its notes added on their pitches' rows, cut at the sequence's end. */
  editsOf?: (pass: NotePass) => readonly Edit[];
  /** Whether each press is taken alone, as a drum's hit: a note where it was struck, however soon it is let go. */
  hits?: boolean;
  id?: string;
  /** Where the notes come from: the page's MIDI devices, notes made in code. */
  input: NoteInput;
  label?: string;
  /** What the notes go into: a sequence of notes, a lane a pitch. */
  sequence: Pick<Sequence, "edit" | "id" | "length" | "spec">;
  transport: Transport;
}): NoteRecording {
  const { input, sequence, transport } = options;
  const listeners = new Set<(change: ModelChange) => void>();
  let state: RecordingState = {
    offset: 0,
    passes: 0,
    phase: "idle",
    recording: false,
  };
  /** The recording going on, none when it is idle: a new one each time, so an input that starts once it is over is let go of. */
  let run: NoteRun | undefined;
  let live: LiveNotes | null = null;

  const phaseNow = () =>
    phaseOf({
      counting: transport.state().counting,
      inputs: inputsOf(run?.notes),
      recording: run !== undefined,
    });

  const emit = (origin: ChangeOrigin, reason: string, gesture = false) => {
    const previous = state;
    const phase = phaseNow();
    const recording = run !== undefined;
    if (phase !== state.phase || recording !== state.recording) {
      state = { ...state, phase, recording };
    }
    const change: ModelChange = {
      gesture,
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      type: "change",
      value: state,
    };
    for (const listener of listeners) {
      listener(change);
    }
  };

  /** The edits of a pass by default: the notes it has a row for, cut at the sequence's end. */
  const notesAdded = ({ notes }: NotePass): Edit[] => {
    const { max, min } = sequence.spec.range ?? { max: 127, min: 0 };
    const length = sequence.length();
    return notes
      .filter(
        (note) =>
          note.pitch >= min && note.pitch <= max && note.start < length - LEAST
      )
      .map((note) => ({
        item: {
          lane: String(note.pitch),
          length: Math.min(note.end, length) - note.start,
          start: note.start,
          velocity: note.velocity,
        },
        type: "add" as const,
      }));
  };

  /** Writes a pass into the sequence, one edit. */
  const write = (pass: NotePass, origin: ChangeOrigin) => {
    const edits = (options.editsOf ?? notesAdded)(pass);
    if (edits.length === 0) {
      return;
    }
    const done = sequence.edit(edits, { ...origin, reason: "record" });
    state = done.ok
      ? { ...state, passes: state.passes + 1 }
      : { ...state, error: done.error };
  };

  /** The notes as a view draws them: a new object, so a view that compares them sees the change. */
  const publish = () => {
    const notes = passesOf(run?.notes)?.live();
    live = notes ? { ...notes, tracks: [sequence.id] } : null;
  };

  /** Ends the recording: the pass so far written, the input stopped. */
  const finish = (origin: ChangeOrigin) => {
    const ended = run;
    if (!ended) {
      return;
    }
    run = undefined;
    passesOf(ended.notes)?.finish();
    letGo(ended.notes);
    live = null;
    emit(origin, "stop");
  };

  /** Takes the notes of a stream from now on, as the transport plays: a key played during a count-in is not taken. */
  const take = (which: NoteRun, stream: NoteStream) => {
    const passes = createNotePasses(
      transport,
      stream,
      { from: passFrom(transport, which.from), hits: options.hits },
      {
        changed: () => {
          publish();
          emit({}, "take", true);
        },
        closed: (pass) => write(pass, which.origin),
        // The punch out ends the recording.
        ended: () => finish(which.origin),
      }
    );
    which.notes = { kind: "taking", passes };
    passes.advance();
    if (run === which) {
      publish();
      emit(which.origin, "take", true);
    }
  };

  const stop: Recording["stop"] = (origin = {}) => {
    if (!run) {
      return { error: "Nothing is being recorded.", ok: false };
    }
    finish(origin);
    // Stopped during its count-in, the transport plays nothing; playing, it plays on.
    if (transport.state().counting) {
      transport.stop(origin);
    }
    return { ok: true, passes: state.passes };
  };

  const record: Recording["record"] = (origin = {}) => {
    if (run) {
      return stop(origin);
    }
    const { counting, playing } = transport.state();
    const asked: NoteRun = {
      from: transport.beat(),
      notes: { kind: "starting" },
      origin,
      started: !(counting || playing),
    };
    run = asked;
    state = {
      offset: state.offset,
      passes: 0,
      phase: state.phase,
      recording: state.recording,
    };
    emit(origin, "record");
    transport.play(origin, { countIn: true });
    // From the start when it was at the end.
    if (asked.started) {
      asked.from = transport.playedFrom();
    }
    startInput(input, {
      goes: () => run === asked,
      ready: (stream) => {
        // Started during the count-in, it is heard by no one until it ends.
        if (transport.state().counting) {
          asked.notes = { kind: "ready", stream };
        } else {
          take(asked, stream);
        }
      },
      refused: (error) => {
        finish(origin);
        state = { ...state, error: `The MIDI input did not start: ${error}` };
        emit(origin, "error");
        // The transport the recording started stops with it.
        if (asked.started) {
          transport.stop(origin);
        }
      },
    }).catch(() => undefined);
    return { ok: true, recording: true };
  };

  /** Follows the transport as it is moved, its loop changed or its count-in ended; stopped, the recording stops with it. */
  const follow = (going: NoteRun, sought: boolean) => {
    const { counting, playing } = transport.state();
    if (!(counting || playing)) {
      stop({ reason: "transport", source: "programmatic" });
      return;
    }
    if (sought) {
      going.from = transport.playedFrom();
    }
    passesOf(going.notes)?.follow(sought);
    // The count-in over, the input that waited for it is taken, before the phase is told.
    if (playing && going.notes?.kind === "ready") {
      take(going, going.notes.stream);
    }
    if (phaseNow() !== state.phase) {
      emit({ source: "programmatic" }, "phase");
    }
  };
  // Each change is told twice, as it is made and committed. A seek changes nothing in the state.
  const unfollow = transport.subscribe(({ previous, type, value }) => {
    if (run && type === "commit") {
      follow(run, value === previous);
    }
  });

  /** What an agent reads: whether it records and what, the passes written, the notes coming. */
  const read = () => ({
    passes: state.passes,
    recording: state.recording,
    ...(state.recording ? { phase: state.phase } : {}),
    ...(live
      ? {
          notes: {
            at: transport.nameOf(live.at),
            beats: Math.round(live.length * 1000) / 1000,
            played: live.notes.length,
          },
        }
      : {}),
    ...(state.error ? { error: state.error } : {}),
  });

  return {
    agent: {
      actions: ["record", "stop"],
      call: (action, _args, origin) => {
        if (action === "record") {
          return record(origin);
        }
        if (action === "stop") {
          return stop(origin);
        }
        return { error: `The recording has no ${action}.`, ok: false };
      },
      component: "recording",
      read,
    },
    confirm: options.confirm,
    destroy: () => {
      stop();
      unfollow();
    },
    get: () => state,
    id: options.id ?? "recording",
    label: options.label ?? "Recording",
    notes: () => live,
    record,
    stop,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
