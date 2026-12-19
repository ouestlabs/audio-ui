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
import type { Transport, TransportState } from "../transport";
import {
  createNotePasses,
  LEAST,
  type NotePass,
  type NotePasses,
  type PlayedNote,
} from "./note-passes";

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
  /** How many samples a beat holds. */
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
/** How often, in milliseconds, a recording of notes looks where the transport is: for a turn of the loop or the punch out with no note played. */
const NOTES_TICK = 20;

/** A pass of notes, closed, with who asked for it and the tracks it goes into. */
interface TakenPass extends NotePass {
  origin: ChangeOrigin;
  tracks: readonly Track[];
}

/** Milliseconds as an agent reads them, to the tenth: `12.5 ms`. */
const millis = (ms: number) => `${Math.round(ms * 10) / 10} ms`;

/** A buffer holding `length` samples and room for `more`, grown by doubling. */
function grown(buffer: Float32Array, length: number, more: number) {
  if (length + more <= buffer.length) {
    return buffer;
  }
  const next = new Float32Array(Math.max(buffer.length * 2, length + more));
  next.set(buffer.subarray(0, length));
  return next;
}

/**
 * Where a recording begun at `position` takes its passes, `beat` the beats a
 * sample lasts: from the position, or with punch in from the loop's start,
 * the samples up to it (or round the loop to it) passed over; each pass to
 * the loop's end when it loops or punches out there, else on and on.
 */
export function placeOf(
  position: number,
  { loop, punch }: Pick<TransportState, "loop" | "punch">,
  beat: number
) {
  // The loop and the punch hold only before the loop's end, as the transport's loop does.
  const inLoop = position < loop.end;
  const loops = loop.on && inLoop;
  const punched = punch.in && inLoop;
  let passAt = position;
  let skip = 0;
  if (punched && position < loop.start) {
    passAt = loop.start;
    skip = Math.round((loop.start - position) / beat);
  } else if (punched && loops && position > loop.start) {
    passAt = loop.start;
    skip = Math.round((loop.end - position) / beat);
  }
  return {
    end: loops || (punch.out && inLoop) ? loop.end : Number.POSITIVE_INFINITY,
    loops,
    passAt,
    skip,
  };
}

/**
 * Recording into an arrangement's tracks, with no framework and no DOM: an
 * input's sound and the notes played written as takes. A take of sound is
 * placed by its samples, not by the clock: its start is where the recording
 * was asked, the moment the input took to start silent, its samples placed
 * as early as the input's latency and the offset say (the transport's
 * position is what is heard: an engine plays ahead of it by its output's
 * latency), and a turn of the loop comes when as many samples came as the
 * loop lasts. Notes are placed
 * by the transport's clock, as played, and their turn of the loop is the
 * clock going back. Each take is a source of its own (audio at the
 * transport's tempo, or MIDI), a take lane of each track armed holding a
 * clip of it, comped onto the track's lane, in one step of undo with the
 * other takes of its turn. A person's button and key and an agent ask the
 * same.
 */
export function createRecording(options: {
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  /** The song's tempo changes: a take recorded through them takes them, so its beats are the song's. */
  meter?: Pick<Meter, "get" | "tempoAt">;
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
  const batch = options.batch ?? (<T>(run: () => T) => run());
  const listeners = new Set<(change: ModelChange) => void>();
  let state: RecordingState = {
    offset: 0,
    overdub: false,
    passes: 0,
    phase: "idle",
    quantize: 0,
    recording: false,
  };
  let live: LiveTake | null = null;
  /** The recording going on: what it records into and where it is. */
  let going:
    | {
        /** Beats a sample lasts. */
        beat: number;
        /** Whether its take has begun: not before the punch in. */
        begun: boolean;
        buffers: Float32Array[];
        /** Where the pass ends, in beats: the loop's end, or none. */
        end: number;
        /** Whether the passes go round the loop. */
        loops: boolean;
        /** Samples of the pass so far. */
        length: number;
        origin: ChangeOrigin;
        /** Where the pass starts, in beats. */
        passAt: number;
        rate: number;
        /** Samples still to pass over before the pass starts: up to the punch in. */
        skip: number;
        stream: RecordStream | null;
        tracks: readonly Track[];
      }
    | undefined;
  /** The notes being recorded: their passes, the input they come from and the tracks they go into. */
  let playing:
    | {
        passes: NotePasses;
        stream: NoteStream;
        ticker: ReturnType<typeof setInterval>;
        tracks: readonly Track[];
      }
    | undefined;
  let liveNotes: LiveNotes | null = null;
  /** Passes of notes closed, for the next step written: a turn of the loop's sound writes them with it. */
  let closed: TakenPass[] = [];
  /** The recording asked for, until its input starts. */
  let asked = 0;

  /** The phase from what it holds now: the transport, and each input placed. */
  const phaseNow = () => {
    const inputs: ("taking" | "waiting")[] = [];
    if (going) {
      inputs.push(going.begun ? "taking" : "waiting");
    }
    if (playing) {
      inputs.push(playing.passes.open() ? "taking" : "waiting");
    }
    return phaseOf({
      counting: transport.state().counting,
      inputs,
      recording: state.recording,
    });
  };

  const emit = (origin: ChangeOrigin, reason: string, gesture = false) => {
    const previous = state;
    const phase = phaseNow();
    if (phase !== state.phase) {
      state = { ...state, phase };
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

  /** The tempo a take from `at` is counted at, and the song's changes after it, from its start: a ramp it began in goes on in it. */
  const takeTempi = (at: number): Pick<AudioSource, "tempi" | "tempo"> => {
    const { bpm } = transport.state();
    const changes = [...(options.meter?.get().tempi ?? [])].sort(
      (a, b) => a.at - b.at
    );
    const tempo = options.meter ? options.meter.tempoAt(at, bpm) : bpm;
    const after = changes
      .filter((change) => change.at > at + LEAST)
      .map((change) => ({ ...change, at: change.at - at }));
    const ramping =
      changes.findLast((change) => change.at <= at + LEAST)?.ramp === true &&
      after.length > 0;
    return after.length === 0
      ? { tempo }
      : {
          tempi: [
            { at: 0, bpm: tempo, ...(ramping ? { ramp: true } : {}) },
            ...after,
          ],
          tempo,
        };
  };

  /** A source id no source has. */
  const freeId = () => {
    let count = sources.get().length + 1;
    while (sources.source(`take-${count}`)) {
      count += 1;
    }
    return `take-${count}`;
  };

  /** Writes a pass of sound as a take of each track it goes into. */
  const writeSound = (sound: NonNullable<typeof going>) => {
    const { buffers, length, origin, passAt, rate } = sound;
    const id = freeId();
    const told = { ...origin, reason: "record" };
    const heard: AudioSource = {
      channels: buffers.map((buffer) => buffer.slice(0, length)),
      id,
      kind: "audio",
      rate,
      ...takeTempi(passAt),
    };
    // Its beats through the song's tempo changes, as it was heard.
    const beats = lengthOf(heard);
    sources.add(heard, told);
    const made = takes.insert(
      sound.tracks.map((track) => track.id),
      told,
      false
    );
    const ids = (made.ok ? made.ids : []) as readonly string[];
    sequence.edit(
      ids.map((lane, index) => ({
        item: {
          lane,
          length: beats,
          name: `${sound.tracks[index]?.name ?? "Take"} take`,
          source: id,
          start: passAt,
        },
        type: "add" as const,
      })),
      told
    );
    for (const lane of ids) {
      takes.comp(lane, passAt, passAt + beats, told);
    }
  };

  /**
   * Adds the notes of a pass to the MIDI clips of each track they are played
   * over, a clip another plays the source of made its own first; returns the
   * notes over no clip, by track.
   */
  const overdub = ({ notes, origin, tracks: into }: TakenPass) => {
    const told = { ...origin, reason: "record" };
    return into.map((track) => {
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
  const writeNotes = (pass: TakenPass) => {
    const notes = quantized(pass.notes, state.quantize ?? 0, pass.at, pass.end);
    if (!state.overdub) {
      writeTake({ ...pass, notes });
      return;
    }
    for (const left of overdub({ ...pass, notes })) {
      const starts = sequence
        .get()
        .filter((item) => item.lane === left.track.id)
        .map((item) => item.start);
      for (const gap of gapsOf(left.notes, starts, pass.end)) {
        writeTake({ ...pass, ...gap, tracks: [left.track] });
      }
    }
  };

  /** Writes a pass of notes as a take of each MIDI track it goes into: a source of its notes, a clip of it on a take lane, comped. */
  const writeTake = ({ at, end, notes, origin, tracks: into }: TakenPass) => {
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

  /** Writes the pass of sound so far, unless `withSound` is false, and the passes of notes closed as takes, one step. */
  const write = (withSound = true) => {
    const sound =
      withSound && going && going.length * going.beat >= LEAST
        ? going
        : undefined;
    const passes = closed;
    closed = [];
    if (!sound && passes.length === 0) {
      return;
    }
    batch(() => {
      // Past the arrangement's end, it lasts until the end of what is written first.
      const end = Math.max(
        sound ? sound.passAt + sound.length * sound.beat : 0,
        ...passes.map((pass) => pass.end)
      );
      if (end > sequence.length()) {
        options.lengthen?.(end, {
          ...(sound?.origin ?? passes[0]?.origin),
          reason: "record",
        });
      }
      if (sound) {
        writeSound(sound);
      }
      for (const pass of passes) {
        writeNotes(pass);
      }
    });
    state = { ...state, passes: state.passes + 1 };
  };

  /** The take as a view draws it: a new object, so a view that compares it sees the change. */
  const publish = () => {
    live = going
      ? {
          at: going.passAt,
          channels: going.buffers,
          length: going.length,
          rate: 1 / going.beat,
          tracks: going.tracks.map((track) => track.id),
        }
      : null;
  };

  /** The notes as a view draws them: a new object, so a view that compares them sees the change. */
  const publishNotes = (now: number) => {
    const notes = playing?.passes.live(now);
    liveNotes =
      notes && playing
        ? { ...notes, tracks: playing.tracks.map((track) => track.id) }
        : null;
  };

  /** Ends the recording: the passes so far written, the inputs stopped. */
  const finish = (origin: ChangeOrigin) => {
    const sound = going;
    const notes = playing;
    if (!(sound || notes)) {
      return;
    }
    notes?.passes.finish();
    write();
    sound?.stream?.stop();
    notes?.stream.stop();
    clearInterval(notes?.ticker);
    going = undefined;
    playing = undefined;
    live = null;
    liveNotes = null;
    state = { ...state, recording: false };
    emit(origin, "stop");
    // The transport plays on, to the arrangement's end: no longer endless.
    transport.stopAtEnd(origin);
  };

  /** Takes a key pressed or let go into the pass, where the transport is. */
  const heardNote = (event: NoteEvent) => {
    const now = transport.beat();
    if (playing?.passes.hear(event, now)) {
      publishNotes(now);
      emit({}, "take", true);
    }
  };

  /** Takes a block of samples: into the pass, a turn of the loop or the punch out ending it. */
  const hear = (block: readonly Float32Array[]) => {
    let from = 0;
    const count = block[0]?.length ?? 0;
    while (going && from < count) {
      const now = going;
      if (now.skip > 0) {
        const passed = Math.min(now.skip, count - from);
        now.skip -= passed;
        from += passed;
        continue;
      }
      const room = Number.isFinite(now.end)
        ? Math.max(
            0,
            Math.round((now.end - now.passAt) / now.beat) - now.length
          )
        : count - from;
      const taken = Math.min(room, count - from);
      now.begun = true;
      now.buffers = block.map((samples, channel) => {
        const buffer = grown(
          now.buffers[channel] ?? new Float32Array(now.rate),
          now.length,
          taken
        );
        buffer.set(samples.subarray(from, from + taken), now.length);
        return buffer;
      });
      now.length += taken;
      from += taken;
      if (taken < room || !Number.isFinite(now.end)) {
        continue;
      }
      // At the loop's end: a turn of the loop starts the next pass, the punch out ends it.
      if (now.loops) {
        // The notes' pass of this turn closed, written with it.
        playing?.passes.advance(transport.beat());
        write();
        now.buffers = [];
        now.length = 0;
        now.passAt = transport.state().loop.start;
      } else {
        finish(now.origin);
      }
    }
    publish();
    emit({}, "take", true);
  };

  /** What waits for the count-in's end: an input started during it, placed when the transport plays, dropped when the recording stopped first. */
  let afterCount: { dropped: () => void; then: () => void; which: number }[] =
    [];

  /**
   * Runs `then` once the transport plays: at once, or when its count-in ends;
   * `dropped` instead when the recording stops first.
   */
  const whenPlaying = (
    which: number,
    then: () => void,
    dropped: () => void
  ) => {
    if (transport.state().counting) {
      afterCount.push({ dropped, then, which });
    } else {
      then();
    }
  };

  /** An input refused: the transport the recording started stops; one that played before plays on, to the arrangement's end. */
  const refused = (origin: ChangeOrigin, started: boolean) => {
    if (started) {
      transport.stop(origin);
    } else {
      transport.stopAtEnd(origin);
    }
  };

  /**
   * Starts the input, and places the take once the transport plays (after a
   * count-in, what came during it heard by no one): from `from`, where the
   * recording was asked, the moment the input took to start silent, so
   * nothing of what was there is left before the take; with punch in, at the
   * loop's start.
   */
  const begin = async (
    which: number,
    recorded: readonly Track[],
    origin: ChangeOrigin,
    from: number,
    started: boolean
  ) => {
    let stream: RecordStream;
    try {
      stream = await input.start();
    } catch (error) {
      if (asked === which) {
        // The notes stop with it.
        finish(origin);
        state = {
          ...state,
          error: `The input did not start: ${error instanceof Error ? error.message : String(error)}`,
          recording: false,
        };
        emit(origin, "error");
        refused(origin, started);
      }
      return;
    }
    // Stopped meanwhile.
    if (asked !== which || !state.recording) {
      stream.stop();
      return;
    }
    state = { ...state, inputLatency: stream.latency ?? 0 };
    whenPlaying(
      which,
      () => place(stream, recorded, origin, from),
      () => stream.stop()
    );
  };

  /** Places the take of a stream as the transport plays, and hears it. */
  const place = (
    stream: RecordStream,
    recorded: readonly Track[],
    origin: ChangeOrigin,
    from: number
  ) => {
    const beat = transport.state().bpm / 60 / stream.rate;
    const now = transport.beat();
    const { end, loops, passAt, skip } = placeOf(now, transport.state(), beat);
    const late = now - from;
    const held = passAt === now && late > 0;
    // Punched in later: its take begins when the transport comes to it.
    const begun = skip === 0;
    // The first sample came this many samples after the sound reached the input: the input's latency and the offset. A play still waiting where it begins leaves later by as much.
    const behind = Math.round(
      ((stream.latency ?? 0) + state.offset / 1000 + transport.held()) *
        stream.rate
    );
    // Where the first sample goes from the pass's start, in samples: before it, those are passed over.
    const first = (held ? Math.round(late / beat) : -skip) - behind;
    going = {
      beat,
      begun,
      buffers: [],
      end,
      length: Math.max(0, first),
      loops,
      origin,
      passAt: held ? from : passAt,
      rate: stream.rate,
      skip: Math.max(0, -first),
      stream,
      tracks: recorded,
    };
    stream.listen(hear);
    publish();
    emit(origin, "take", true);
  };

  /** Starts the note input, and takes its notes from `from`, where the recording was asked, or the punch in, once the transport plays: a key played during a count-in is not taken. */
  const beginNotes = async (
    which: number,
    recorded: readonly Track[],
    origin: ChangeOrigin,
    from: number,
    started: boolean
  ) => {
    let stream: NoteStream;
    try {
      stream = await (options.notes as NoteInput).start();
    } catch (error) {
      if (asked === which) {
        finish(origin);
        state = {
          ...state,
          error: `The MIDI input did not start: ${error instanceof Error ? error.message : String(error)}`,
          recording: false,
        };
        emit(origin, "error");
        refused(origin, started);
      }
      return;
    }
    // Stopped meanwhile.
    if (asked !== which || !state.recording) {
      stream.stop();
      return;
    }
    whenPlaying(
      which,
      () => placeNotes(stream, recorded, origin, from),
      () => stream.stop()
    );
  };

  /** Takes the notes of a stream as the transport plays. */
  const placeNotes = (
    stream: NoteStream,
    recorded: readonly Track[],
    origin: ChangeOrigin,
    from: number
  ) => {
    const { end, loops, passAt } = placeOf(from, transport.state(), 1);
    const passes = createNotePasses(
      transport,
      { at: passAt, end, from, loops },
      {
        closed: (pass) => closed.push({ ...pass, origin, tracks: recorded }),
        // The punch out ends the recording.
        ended: () => finish(origin),
        // With sound recorded, its turn writes them with it, unless it came first, its new pass under half the loop.
        turned: (next) => {
          if (!going || going.length * going.beat < (next.end - next.at) / 2) {
            write(false);
          }
        },
      }
    );
    playing = {
      passes,
      stream,
      ticker: setInterval(() => {
        const now = transport.beat();
        passes.advance(now);
        if (playing) {
          publishNotes(now);
          emit({}, "take", true);
        }
      }, NOTES_TICK),
      tracks: recorded,
    };
    stream.listen(heardNote);
    passes.advance(transport.beat());
    publishNotes(transport.beat());
    emit(origin, "take", true);
  };

  const stop: Recording["stop"] = (origin = {}) => {
    if (!state.recording) {
      return { error: "Nothing is being recorded.", ok: false };
    }
    asked += 1;
    if (going || playing) {
      finish(origin);
    } else {
      state = { ...state, recording: false };
      emit(origin, "stop");
    }
    // Stopped during its count-in, the transport plays nothing; playing, it plays on to the arrangement's end.
    if (transport.state().counting) {
      transport.stop(origin);
    } else {
      transport.stopAtEnd(origin);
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
    if (state.recording) {
      return stop(origin);
    }
    const recorded = armed();
    const played = armedMidi();
    if (recorded.length + played.length === 0) {
      return {
        error: options.notes
          ? "No track is armed: arm an audio or a MIDI track to record into it."
          : "No audio track is armed: arm one to record into it (a MIDI track records nothing here).",
        ok: false,
      };
    }
    asked += 1;
    state = {
      offset: state.offset,
      overdub: state.overdub,
      passes: 0,
      phase: state.phase,
      quantize: state.quantize,
      recording: true,
    };
    emit(origin, "record");
    // Where it was asked: what hears the transport play may take a while.
    const from = transport.beat();
    // Whether it starts the transport: an input that refuses stops it then.
    const was = transport.state();
    const started = !(was.counting || was.playing);
    // It records on past the arrangement's end, after the count-in when it is on.
    transport.play(origin, { countIn: true, endless: true });
    if (recorded.length > 0) {
      begin(asked, recorded, origin, from, started).catch(() => undefined);
    }
    if (played.length > 0) {
      beginNotes(asked, played, origin, from, started).catch(() => undefined);
    }
    return {
      ok: true,
      recording: true,
      tracks: tracks
        .get()
        .filter((track) => recorded.includes(track) || played.includes(track))
        .map((track) => track.name),
    };
  };

  // The count-in over, what waited for it is placed, before the phase is told; the transport stopped, the recording stops with it.
  const stops = [
    transport.subscribe(() => {
      const now = transport.state();
      if (afterCount.length > 0 && !now.counting) {
        const due = afterCount;
        afterCount = [];
        for (const each of due) {
          if (each.which === asked && state.recording && now.playing) {
            each.then();
          } else {
            each.dropped();
          }
        }
      }
      if (state.recording && !(now.playing || now.counting)) {
        stop({ reason: "transport", source: "programmatic" });
      } else if (phaseNow() !== state.phase) {
        emit({ source: "programmatic" }, "phase");
      }
    }),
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
      if (state.recording) {
        stop();
      }
      for (const each of stops) {
        each();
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
 * takes them: each pass, its end or a turn of the loop, is written into the
 * sequence as one edit, its notes added to those there (an overdub), so one
 * step of undo each. A note the sequence has no row for, or past its end, is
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
  /** The notes being recorded: their passes and the input they come from. */
  let playing:
    | {
        passes: NotePasses;
        stream: NoteStream;
        ticker: ReturnType<typeof setInterval>;
      }
    | undefined;
  let live: LiveNotes | null = null;
  /** The recording asked for, until its input starts. */
  let asked = 0;
  /** What waits for the count-in's end: the input started during it, placed when the transport plays, stopped when the recording stopped first. */
  let afterCount:
    | { dropped: () => void; placed: () => void; which: number }
    | undefined;

  const phaseNow = () =>
    phaseOf({
      counting: transport.state().counting,
      inputs: playing ? [playing.passes.open() ? "taking" : "waiting"] : [],
      recording: state.recording,
    });

  const emit = (origin: ChangeOrigin, reason: string, gesture = false) => {
    const previous = state;
    const phase = phaseNow();
    if (phase !== state.phase) {
      state = { ...state, phase };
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
  const publish = (now: number) => {
    const notes = playing?.passes.live(now);
    live = notes ? { ...notes, tracks: [sequence.id] } : null;
  };

  /** Ends the recording: the pass so far written, the input stopped. */
  const finish = (origin: ChangeOrigin) => {
    const notes = playing;
    if (!notes) {
      return;
    }
    notes.passes.finish();
    notes.stream.stop();
    clearInterval(notes.ticker);
    playing = undefined;
    live = null;
    state = { ...state, recording: false };
    emit(origin, "stop");
  };

  /** Takes a key pressed or let go into the pass, where the transport is. */
  const heard = (event: NoteEvent) => {
    const now = transport.beat();
    if (playing?.passes.hear(event, now)) {
      publish(now);
      emit({}, "take", true);
    }
  };

  /** Takes the notes of a stream as the transport plays, from `from`, or the punch in. */
  const place = (stream: NoteStream, origin: ChangeOrigin, from: number) => {
    const { end, loops, passAt } = placeOf(from, transport.state(), 1);
    const passes = createNotePasses(
      transport,
      { at: passAt, end, from, hits: options.hits, loops },
      {
        closed: (pass) => write(pass, origin),
        // The punch out ends the recording.
        ended: () => finish(origin),
      }
    );
    playing = {
      passes,
      stream,
      ticker: setInterval(() => {
        const now = transport.beat();
        passes.advance(now);
        if (playing) {
          publish(now);
          emit({}, "take", true);
        }
      }, NOTES_TICK),
    };
    stream.listen(heard);
    passes.advance(transport.beat());
    publish(transport.beat());
    emit(origin, "take", true);
  };

  /** Starts the input, and takes its notes once the transport plays: a key played during a count-in is not taken. */
  const begin = async (
    which: number,
    origin: ChangeOrigin,
    from: number,
    started: boolean
  ) => {
    let stream: NoteStream;
    try {
      stream = await input.start();
    } catch (error) {
      if (asked === which) {
        state = {
          ...state,
          error: `The MIDI input did not start: ${error instanceof Error ? error.message : String(error)}`,
          recording: false,
        };
        emit(origin, "error");
        // The transport the recording started stops with it.
        if (started) {
          transport.stop(origin);
        }
      }
      return;
    }
    // Stopped meanwhile.
    if (asked !== which || !state.recording) {
      stream.stop();
      return;
    }
    if (transport.state().counting) {
      afterCount = {
        dropped: () => stream.stop(),
        placed: () => place(stream, origin, from),
        which,
      };
    } else {
      place(stream, origin, from);
    }
  };

  const stop: Recording["stop"] = (origin = {}) => {
    if (!state.recording) {
      return { error: "Nothing is being recorded.", ok: false };
    }
    asked += 1;
    if (playing) {
      finish(origin);
    } else {
      state = { ...state, recording: false };
      emit(origin, "stop");
    }
    // Stopped during its count-in, the transport plays nothing; playing, it plays on.
    if (transport.state().counting) {
      transport.stop(origin);
    }
    return { ok: true, passes: state.passes };
  };

  const record: Recording["record"] = (origin = {}) => {
    if (state.recording) {
      return stop(origin);
    }
    asked += 1;
    state = {
      offset: state.offset,
      passes: 0,
      phase: state.phase,
      recording: true,
    };
    emit(origin, "record");
    const was = transport.state();
    const started = !(was.counting || was.playing);
    transport.play(origin, { countIn: true });
    // Where it plays from, its count-in counted before it: from the start when it was at the end.
    const from = transport.beat();
    begin(asked, origin, from, started).catch(() => undefined);
    return { ok: true, recording: true };
  };

  // The count-in over, the input that waited for it is placed, before the phase is told; the transport stopped, the recording stops with it.
  const stops = [
    transport.subscribe(() => {
      const now = transport.state();
      if (afterCount && !now.counting) {
        const due = afterCount;
        afterCount = undefined;
        if (due.which === asked && state.recording && now.playing) {
          due.placed();
        } else {
          due.dropped();
        }
      }
      if (state.recording && !(now.playing || now.counting)) {
        stop({ reason: "transport", source: "programmatic" });
      } else if (phaseNow() !== state.phase) {
        emit({ source: "programmatic" }, "phase");
      }
    }),
  ];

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
      if (state.recording) {
        stop();
      }
      for (const each of stops) {
        each();
      }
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
