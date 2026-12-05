import type { Meter } from "@/models/meter";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";
import type { Sequence } from "@/models/sequence";
import {
  type AudioSource,
  lengthOf,
  type NoteShown,
  type Sources,
} from "@/models/sources";
import type { Takes } from "@/models/takes";
import type { Track, Tracks } from "@/models/tracks";
import type { Transport, TransportState } from "@/models/transport";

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
  /** The takes written by the recording going on, or the last one. */
  passes: number;
  /** What it is doing: idle, its inputs starting, counting in, waiting for the punch in, or recording. */
  phase: RecordingPhase;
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
  /** Stops recording, the transport playing on: the take so far is written. */
  stop: (origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** The take being recorded, `null` when none is: the same object until more comes. */
  take: () => LiveTake | null;
}

/** How far a take's offset goes either way, in milliseconds. */
export const MAX_OFFSET = 500;
/** A pass shorter than this, in beats, is no take, and a note shorter is no note. */
const LEAST = 1e-3;
/** How often, in milliseconds, a recording of notes looks where the transport is: for a turn of the loop or the punch out with no note played. */
const NOTES_TICK = 20;

/** A note played into a pass, in beats from the start of the arrangement. */
interface PlayedNote {
  end: number;
  pitch: number;
  start: number;
  velocity: number;
}

/** A pass of notes, closed: where it starts and ends, the notes played in it and the tracks it goes into. */
interface NotePass {
  at: number;
  end: number;
  notes: readonly PlayedNote[];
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
    passes: 0,
    phase: "idle",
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
  /** The notes being recorded: the pass they go into and the keys held. */
  let playing:
    | {
        /** Where the pass starts, in beats. */
        at: number;
        /** The notes of the pass let go. */
        done: PlayedNote[];
        /** Where the passes end, in beats: the loop's end, or none. */
        end: number;
        /** The keys held, by pitch: where each was pressed and how hard. */
        held: Map<number, { start: number; velocity: number }>;
        /** Where the transport was last seen: a turn of the loop is it going back. */
        last: number;
        /** The turns of the loop the transport had made when last seen: one more is a turn, even where it is past where it was. */
        turns: number;
        /** Whether the passes go round the loop. */
        loops: boolean;
        /** Whether notes are taken: not before the punch in. */
        open: boolean;
        origin: ChangeOrigin;
        stream: NoteStream;
        ticker: ReturnType<typeof setInterval>;
        tracks: readonly Track[];
        /** Punched in after the loop's start: the notes are taken from its next turn. */
        waitTurn: boolean;
      }
    | undefined;
  let liveNotes: LiveNotes | null = null;
  /** Passes of notes closed, for the next step written: a turn of the loop's sound writes them with it. */
  let closed: NotePass[] = [];
  /** The recording asked for, until its input starts. */
  let asked = 0;

  /** The phase from what it holds now: the transport, and each input placed. */
  const phaseNow = () => {
    const inputs: ("taking" | "waiting")[] = [];
    if (going) {
      inputs.push(going.begun ? "taking" : "waiting");
    }
    if (playing) {
      inputs.push(playing.open ? "taking" : "waiting");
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
      ? tracks.get().filter((track) => track.armed && track.kind === "midi")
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

  /** Writes a pass of notes as a take of each MIDI track it goes into: a source of its notes, a clip of it on a take lane, comped. */
  const writeNotes = ({ at, end, notes, origin, tracks: into }: NotePass) => {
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
    const pass = playing;
    liveNotes =
      pass?.open === true
        ? {
            at: pass.at,
            length: Math.max(0, Math.min(now, pass.end) - pass.at),
            notes: [
              ...pass.done.map((note) => ({
                at: note.start - pass.at,
                length: note.end - note.start,
                pitch: note.pitch,
                velocity: note.velocity,
              })),
              ...[...pass.held].map(([pitch, held]) => ({
                at: held.start - pass.at,
                length: Math.max(0, now - held.start),
                pitch,
                velocity: held.velocity,
              })),
            ],
            tracks: pass.tracks.map((track) => track.id),
          }
        : null;
  };

  /** Closes the pass of notes at `end`: the keys held end there, and go on from the loop's start when it turns. */
  const closeNotes = (end: number, turns: boolean) => {
    const pass = playing;
    if (!pass) {
      return;
    }
    const notes = [
      ...pass.done,
      ...[...pass.held].map(([pitch, held]) => ({ end, pitch, ...held })),
    ].filter((note) => note.end - note.start >= LEAST);
    if (notes.length > 0) {
      closed.push({
        at: pass.at,
        end,
        notes,
        origin: pass.origin,
        tracks: pass.tracks,
      });
    }
    pass.done = [];
    if (turns) {
      const {
        loop: { start },
      } = transport.state();
      pass.at = start;
      for (const held of pass.held.values()) {
        held.start = start;
      }
    } else {
      pass.held.clear();
    }
  };

  /** Ends the recording: the passes so far written, the inputs stopped. */
  const finish = (origin: ChangeOrigin) => {
    const sound = going;
    const notes = playing;
    if (!(sound || notes)) {
      return;
    }
    if (notes) {
      if (notes.loops) {
        advance(transport.beat());
      }
      const now = Math.min(Math.max(transport.beat(), notes.at), notes.end);
      closeNotes(notes.open ? now : notes.at, false);
    }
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

  /** Follows the transport for the notes: a turn of the loop closes their pass, the punch out ends the recording. */
  const advance = (now: number) => {
    const pass = playing;
    if (!pass) {
      return;
    }
    // Its turns counted, for when nothing looked while the loop went round: a hidden tab holds the timers back.
    const turns = transport.turns();
    const turned = turns > pass.turns || now < pass.last - LEAST;
    pass.last = now;
    pass.turns = turns;
    if (!pass.open) {
      pass.open = pass.waitTurn ? turned : now >= pass.at;
      return;
    }
    if (pass.loops && turned) {
      closeNotes(pass.end, true);
      // With sound recorded, its turn writes them with it, unless it came first, its new pass under half the loop.
      if (!going || going.length * going.beat < (pass.end - pass.at) / 2) {
        write(false);
      }
    } else if (!pass.loops && now >= pass.end) {
      finish(pass.origin);
    }
  };

  /** Takes a key pressed or let go into the pass, where the transport is. */
  const heardNote = (event: NoteEvent) => {
    const now = transport.beat();
    advance(now);
    const pass = playing;
    if (!pass?.open) {
      return;
    }
    if (event.on) {
      if (!pass.held.has(event.pitch)) {
        pass.held.set(event.pitch, {
          start: Math.max(now, pass.at),
          velocity: event.velocity,
        });
      }
    } else {
      const held = pass.held.get(event.pitch);
      if (held) {
        pass.held.delete(event.pitch);
        pass.done.push({
          end: Math.min(now, pass.end),
          pitch: event.pitch,
          ...held,
        });
      }
    }
    publishNotes(now);
    emit({}, "take", true);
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
        advance(transport.beat());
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
    // The first sample came this many samples after the sound reached the input: the input's latency and the offset.
    const behind = Math.round(
      ((stream.latency ?? 0) + state.offset / 1000) * stream.rate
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
    playing = {
      at: passAt,
      done: [],
      end,
      held: new Map(),
      last: from,
      loops,
      open: passAt === from,
      origin,
      stream,
      ticker: setInterval(() => {
        const now = transport.beat();
        advance(now);
        if (playing) {
          publishNotes(now);
          emit({}, "take", true);
        }
      }, NOTES_TICK),
      tracks: recorded,
      turns: transport.turns(),
      waitTurn: passAt < from,
    };
    stream.listen(heardNote);
    advance(transport.beat());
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
      passes: 0,
      phase: state.phase,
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
      actions: ["record", "stop", "offset"],
      call: (action, args, origin) => {
        if (action === "record") {
          return record(origin);
        }
        if (action === "offset") {
          return setOffset(args[0] as number, origin);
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
        passes: state.passes,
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
