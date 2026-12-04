import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";
import type { Sequence } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import type { Takes } from "@/models/takes";
import type { Track, Tracks } from "@/models/tracks";
import type { Transport, TransportState } from "@/models/transport";

/** Samples coming in, a channel each: what an input gives as it records. */
export interface RecordStream {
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

/** What a recording is doing, as its listeners and an agent read it. */
export interface RecordingState {
  /** Why the last recording could not start: the input refused. */
  error?: string;
  /** The takes written by the recording going on, or the last one. */
  passes: number;
  recording: boolean;
}

export interface Recording {
  readonly agent: AgentFace;
  readonly confirm?: string;
  destroy: () => void;
  get: () => RecordingState;
  readonly id: string;
  readonly label: string;
  /**
   * Records into the audio tracks armed: plays the transport if it is
   * stopped, and takes the input's sound from the position, or from the
   * loop's start with punch in, until `stop`, the transport stopped, or the
   * loop's end with punch out. Each pass, its end or a turn of the loop, is a
   * take of each track, one step. While recording, it stops.
   */
  record: (origin?: ChangeOrigin) => ModelCallResult;
  /** Stops recording, the transport playing on: the take so far is written. */
  stop: (origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** The take being recorded, `null` when none is: the same object until more comes. */
  take: () => LiveTake | null;
}

/** A pass shorter than this, in beats, is no take. */
const LEAST = 1e-3;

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
 * Recording into an arrangement's audio tracks, with no framework and no DOM:
 * an input's sound written as takes. A take is placed by its samples, not by
 * the clock: its start is where the recording was asked, the moment the
 * input took to start silent, and a turn of the loop comes when as many
 * samples came as the loop lasts. Each take
 * is an audio source of its own, at the transport's tempo, a take lane of
 * each track armed holding a clip of it, comped onto the track's lane, in
 * one step of undo. A person's button and key and an agent ask the same.
 */
export function createRecording(options: {
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  confirm?: string;
  id?: string;
  input: RecordInput;
  label?: string;
  sequence: Sequence;
  sources: Sources;
  takes: Takes;
  tracks: Tracks;
  transport: Transport;
}): Recording {
  const { input, sequence, sources, takes, tracks, transport } = options;
  const batch = options.batch ?? (<T>(run: () => T) => run());
  const listeners = new Set<(change: ModelChange) => void>();
  let state: RecordingState = { passes: 0, recording: false };
  let live: LiveTake | null = null;
  /** The recording going on: what it records into and where it is. */
  let going:
    | {
        /** Beats a sample lasts. */
        beat: number;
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
  /** The recording asked for, until its input starts. */
  let asked = 0;

  const emit = (origin: ChangeOrigin, reason: string, gesture = false) => {
    const previous = state;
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

  /** A source id no source has. */
  const freeId = () => {
    let count = sources.get().length + 1;
    while (sources.source(`take-${count}`)) {
      count += 1;
    }
    return `take-${count}`;
  };

  /** Writes the pass so far as a take of each track, one step. */
  const write = () => {
    if (!going || going.length * going.beat < LEAST) {
      return;
    }
    const { beat, buffers, length, origin, passAt, rate } = going;
    const id = freeId();
    const beats = length * beat;
    const told = { ...origin, reason: "record" };
    batch(() => {
      sources.add(
        {
          channels: buffers.map((buffer) => buffer.slice(0, length)),
          id,
          kind: "audio",
          rate,
          tempo: transport.state().bpm,
        },
        told
      );
      const made = takes.insert(
        going?.tracks.map((track) => track.id),
        told,
        false
      );
      const ids = (made.ok ? made.ids : []) as readonly string[];
      sequence.edit(
        ids.map((lane, index) => ({
          item: {
            lane,
            length: beats,
            name: `${going?.tracks[index]?.name ?? "Take"} take`,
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

  /** Ends the recording: the pass so far written, the input stopped. */
  const finish = (origin: ChangeOrigin) => {
    const now = going;
    if (!now) {
      return;
    }
    write();
    now.stream?.stop();
    going = undefined;
    live = null;
    state = { ...state, recording: false };
    emit(origin, "stop");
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

  /**
   * Starts the input, and places the take: from `from`, where the recording
   * was asked, the moment the input took to start silent, so nothing of what
   * was there is left before the take; with punch in, at the loop's start.
   */
  const begin = async (
    which: number,
    recorded: readonly Track[],
    origin: ChangeOrigin,
    from: number
  ) => {
    let stream: RecordStream;
    try {
      stream = await input.start();
    } catch (error) {
      if (asked === which) {
        going = undefined;
        state = {
          ...state,
          error: `The input did not start: ${error instanceof Error ? error.message : String(error)}`,
          recording: false,
        };
        emit(origin, "error");
      }
      return;
    }
    // Stopped meanwhile.
    if (asked !== which || !state.recording) {
      stream.stop();
      return;
    }
    const beat = transport.state().bpm / 60 / stream.rate;
    const now = transport.beat();
    const { end, loops, passAt, skip } = placeOf(now, transport.state(), beat);
    const late = now - from;
    const held = passAt === now && late > 0;
    going = {
      beat,
      buffers: [],
      end,
      length: held ? Math.round(late / beat) : 0,
      loops,
      origin,
      passAt: held ? from : passAt,
      rate: stream.rate,
      skip,
      stream,
      tracks: recorded,
    };
    stream.listen(hear);
    publish();
    emit(origin, "take", true);
  };

  const stop: Recording["stop"] = (origin = {}) => {
    if (!state.recording) {
      return { error: "Nothing is being recorded.", ok: false };
    }
    asked += 1;
    if (going) {
      finish(origin);
    } else {
      state = { ...state, recording: false };
      emit(origin, "stop");
    }
    return { ok: true, passes: state.passes };
  };

  const record: Recording["record"] = (origin = {}) => {
    if (state.recording) {
      return stop(origin);
    }
    const recorded = armed();
    if (recorded.length === 0) {
      return {
        error:
          "No audio track is armed: arm one to record into it (a MIDI track records nothing yet).",
        ok: false,
      };
    }
    asked += 1;
    state = { passes: 0, recording: true };
    emit(origin, "record");
    // Where it was asked: what hears the transport play may take a while.
    const from = transport.beat();
    // It records on past the arrangement's end.
    transport.play(origin, { endless: true });
    begin(asked, recorded, origin, from).catch(() => undefined);
    return {
      ok: true,
      recording: true,
      tracks: recorded.map((track) => track.name),
    };
  };

  // The transport stopped, the recording stops with it.
  const stops = [
    transport.subscribe(() => {
      if (state.recording && !transport.state().playing) {
        stop({ reason: "transport", source: "programmatic" });
      }
    }),
  ];

  return {
    agent: {
      actions: ["record", "stop"],
      call: (action, _args, origin) => {
        if (action === "record") {
          return record(origin);
        }
        return action === "stop"
          ? stop(origin)
          : { error: `The recording has no ${action}.`, ok: false };
      },
      component: "recording",
      read: () => ({
        armed: armed().map((track) => track.name),
        passes: state.passes,
        recording: state.recording,
        ...(live
          ? {
              take: {
                at: transport.nameOf(live.at),
                beats: Math.round((live.length / live.rate) * 1000) / 1000,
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
    record,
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
