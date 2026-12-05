import {
  quartersAtSeconds,
  secondsAt,
  sectionsOf,
  type TimelineTempoChange,
} from "@/components/audio-ui/timeline/core/meter";
import { DEFAULT_TEMPO, secondsPerBeat, type Tempo } from "@/lib/engine/time";
import type { Meter, MeterValue } from "@/models/meter";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import {
  type ChangeOrigin,
  createParameter,
  type Parameter,
} from "@/models/parameter";
import type { Player } from "@/models/player";
import { type Places, POSITION_TAKES, placesOf } from "@/models/time";

/** How near the end, in beats, a position is at the end. */
const AT_END = 1e-6;

/** Where the loop runs, in beats from the start, and whether it does. */
export interface Loop {
  end: number;
  on: boolean;
  start: number;
}

/** Whether recording starts only at the loop's start (`in`) and stops at its end (`out`). */
export interface Punch {
  in: boolean;
  out: boolean;
}

/** The count-in a recording plays first: its clicks alone for `bars` bars, the transport waiting, when it is on. */
export interface CountIn {
  bars: number;
  on: boolean;
}

/** A count-in going on, read per frame: it counts the beats of the signature at the position, as the metronome clicks them (an eighth in 6/8). */
export interface Countdown {
  /** Its beats a bar. */
  bar: number;
  /** A beat, in quarter notes. */
  beat: number;
  /** Its beats in all. */
  beats: number;
  /** The beats left now, with what is left of the one going on. */
  left: number;
}

/** The lengths a count-in has, in bars. */
export const COUNT_IN_BARS = [1, 2, 4] as const;

/** What the transport is doing, as its listeners and an agent read it. */
export interface TransportState {
  /** Whether a control moved while recording writes its automation. */
  automationArm: boolean;
  bpm: number;
  countIn: CountIn;
  /** Whether a count-in goes on: the transport plays once it ends. */
  counting: boolean;
  loop: Loop;
  /** Whether the metronome clicks the beats while it plays. */
  metronome: boolean;
  playing: boolean;
  punch: Punch;
}

export interface Transport {
  readonly agent: AgentFace;
  /** Switches the automation arm, which makes a control moved while recording write its lane: `on` given, or the other way round. */
  automationArm: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** The position in beats from the start, now: read it per frame, it is never pushed. */
  beat: () => number;
  readonly confirm?: string;
  /** The count-in going on, now, `undefined` when none is: read it per frame. */
  countdown: () => Countdown | undefined;
  /** Switches the count-in a recording plays first: `true` or `false`, a length in bars (1, 2 or 4) that switches it on, or the other way round with nothing. */
  countIn: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  readonly id: string;
  readonly label: string;
  /** Loops between two positions, or stops looping with `false`. */
  loop: (
    start: unknown,
    end?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Switches the metronome: `on` given, or the other way round. */
  metronome: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Moves the loop's edges, in beats, on or off as it is: what a time command and an undo do. */
  moveLoop: (
    start: number,
    end: number,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** A position in beats as bars, beats and sixteenths: `"3.2.1"`. */
  nameOf: (beat: number) => string;
  /** The beats a text or a number names, or `undefined`. */
  parse: (position: unknown) => number | undefined;
  /**
   * Plays from the position, or from the start at the arrangement's end;
   * `endless` plays on past the end, as a recording does, until it stops.
   * With `countIn`, the count-in first when it is on: the transport waits,
   * `counting`, and plays when it ends, from the moment it was due.
   */
  play: (
    origin?: ChangeOrigin,
    options?: { countIn?: boolean; endless?: boolean }
  ) => ModelCallResult;
  /** Switches punch in or out, at the loop's edges: `on` given, or the other way round. */
  punch: (
    edge: unknown,
    on?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  seek: (position: unknown, origin?: ChangeOrigin) => ModelCallResult;
  state: () => TransportState;
  stop: (origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** The tempo, a parameter a BPM field binds to. */
  readonly tempo: Parameter;
  /** How many times the loop has gone round since play began or the position last moved, now: a turn is counted even when nothing looked while it went, as in a hidden tab whose timers are held back longer than the loop lasts. */
  turns: () => number;
}

/**
 * A transport: play, stop, the position, the loop and the tempo, with no
 * framework and no DOM. The position runs on a clock and is read when asked,
 * so a playhead reads it per frame; a play button, a ruler, an engine and an
 * agent all move it through its verbs, in bars and beats.
 */
export function createTransport(
  options: {
    /** Seconds, rising: an AudioContext's `currentTime`, or the page's clock. */
    clock?: () => number;
    confirm?: string;
    id?: string;
    label?: string;
    /** The song's signatures and tempo changes: positions are named in its bars and run through its tempi. */
    meter?: Pick<Meter, "get" | "signatureAt" | "subscribe"> & Places;
    tempo?: Tempo;
  } = {}
): Transport {
  const { meter } = options;
  const clock = options.clock ?? (() => performance.now() / 1000);
  const signature = { ...DEFAULT_TEMPO, ...options.tempo };
  const tempo = createParameter(
    {
      default: signature.bpm,
      id: "tempo",
      label: "Tempo",
      max: 999,
      min: 20,
      step: 0.01,
      unit: "BPM",
    },
    { confirm: options.confirm }
  );
  let playing = false;
  let anchor = { beat: 0, time: clock() };
  let loop: Loop = { end: signature.beatsPerBar * 4, on: false, start: 0 };
  let punch: Punch = { in: false, out: false };
  let metronome = false;
  let automationArm = false;
  let countIn: CountIn = { bars: 1, on: false };
  /** The count-in going on: what it counts, when it began and how long it lasts, on the clock, and the timer that plays at its end. */
  let counting:
    | {
        bar: number;
        beat: number;
        beats: number;
        seconds: number;
        start: number;
        timer: ReturnType<typeof setTimeout>;
      }
    | undefined;
  const stateNow = (): TransportState => ({
    automationArm,
    bpm: tempo.get() as number,
    countIn,
    counting: counting !== undefined,
    loop,
    metronome,
    playing,
    punch,
  });
  let state: TransportState = stateNow();
  const listeners = new Set<(change: ModelChange) => void>();

  const tempoNow = (bpm = tempo.get() as number): Tempo => ({
    ...signature,
    bpm,
  });

  // Whether it plays on past the end, until it stops.
  let endless = false;
  /** The arrangement's end, in beats: the meter's length; none without a meter, or played endless. */
  const endOf = () => (endless ? undefined : meter?.length?.());

  /** How far it has gone since its anchor, in beats through the tempi, before the loop brings it back. */
  const runAt = (
    now: number,
    bpm?: number,
    tempi: readonly TimelineTempoChange[] | undefined = meter?.get().tempi
  ) => {
    const elapsed = now - anchor.time;
    const at = bpm ?? (tempo.get() as number);
    return tempi
      ? quartersAtSeconds(
          secondsAt(anchor.beat, at, tempi) + elapsed,
          at,
          tempi
        )
      : anchor.beat + elapsed / secondsPerBeat(tempoNow(bpm));
  };
  const beatAt = (
    now: number,
    bpm?: number,
    tempi: readonly TimelineTempoChange[] | undefined = meter?.get().tempi
  ) => {
    if (!playing) {
      return anchor.beat;
    }
    const run = runAt(now, bpm, tempi);
    const length = loop.end - loop.start;
    if (loop.on && length > 0 && anchor.beat < loop.end && run >= loop.end) {
      return loop.start + ((run - loop.start) % length);
    }
    // It goes no further than the arrangement's end.
    const end = endOf();
    return end !== undefined && anchor.beat < end ? Math.min(run, end) : run;
  };
  const beat = () => beatAt(clock());
  const turns = () => {
    const length = loop.end - loop.start;
    if (!(playing && loop.on) || length <= 0 || anchor.beat >= loop.end) {
      return 0;
    }
    const run = runAt(clock());
    return run < loop.end ? 0 : Math.floor((run - loop.start) / length);
  };

  const places = meter ?? placesOf(signature);
  const { nameOf, parse } = places;

  // Playing on to the end, it stops there: a timer set for when it comes, set again at each change.
  let ending: ReturnType<typeof setTimeout> | undefined;
  const reachEnd = () => {
    ending = undefined;
    const end = endOf();
    if (!playing || end === undefined) {
      return;
    }
    if (beat() < end - AT_END) {
      watchEnd();
      return;
    }
    anchor = { beat: end, time: clock() };
    playing = false;
    emit({ reason: "end", source: "programmatic" }, "end");
  };
  const watchEnd = () => {
    clearTimeout(ending);
    ending = undefined;
    const end = endOf();
    const looping = loop.on && loop.end > loop.start && anchor.beat < loop.end;
    if (!playing || end === undefined || looping) {
      return;
    }
    const at = tempo.get() as number;
    const tempi = meter?.get().tempi ?? [];
    const left = secondsAt(end, at, tempi) - secondsAt(beat(), at, tempi);
    ending = setTimeout(reachEnd, Math.max(0, left * 1000));
  };

  const emit = (origin: ChangeOrigin, reason: string) => {
    const previous = state;
    state = stateNow();
    const change = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: state,
    };
    watchEnd();
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
  };

  const positionError = (asked: unknown) =>
    `${POSITION_TAKES} ${JSON.stringify(asked)} is not.`;

  const where = () => ({
    ...(counting ? { counting: true } : {}),
    ok: true as const,
    playing,
    position: nameOf(beat()),
  });

  /** The count-in ended: it plays from the moment it was due, a page's timer coming late or not. */
  const counted = (origin: ChangeOrigin) => {
    const ended = counting;
    counting = undefined;
    if (ended) {
      anchor = { beat: anchor.beat, time: ended.start + ended.seconds };
      playing = true;
      emit(origin, "play");
    }
  };
  /** Counts the count-in in before playing from `from`: its bars of the signature and at the tempo there. */
  const countFrom = (from: number, origin: ChangeOrigin) => {
    const signatures = meter?.get().signatures ?? [];
    const section = sectionsOf(signatures[0] ?? signature, signatures).findLast(
      (each) => each.at <= from + AT_END
    );
    const bar = section?.beatsPerBar ?? signature.beatsPerBar;
    const length = section?.beat ?? 4 / signature.beatUnit;
    const beats = countIn.bars * bar;
    const at = tempo.get() as number;
    const tempi = meter?.get().tempi ?? [];
    const seconds =
      secondsAt(from + beats * length, at, tempi) - secondsAt(from, at, tempi);
    const start = clock();
    anchor = { beat: from, time: start };
    counting = {
      bar,
      beat: length,
      beats,
      seconds,
      start,
      timer: setTimeout(() => counted(origin), seconds * 1000),
    };
    emit(origin, "countIn");
  };

  const play = (
    origin: ChangeOrigin = {},
    how: { countIn?: boolean; endless?: boolean } = {}
  ) => {
    if (how.endless && !endless) {
      endless = true;
      watchEnd();
    }
    if (!(playing || counting)) {
      // Played from the end, it starts again from the start.
      const end = endOf();
      const from =
        end !== undefined && anchor.beat >= end - AT_END ? 0 : anchor.beat;
      if (how.countIn && countIn.on) {
        countFrom(from, origin);
        return where();
      }
      anchor = { beat: from, time: clock() };
      playing = true;
      emit(origin, "play");
    }
    return where();
  };

  const stop = (origin: ChangeOrigin = {}) => {
    if (counting) {
      // The count-in stopped: it plays nothing.
      clearTimeout(counting.timer);
      counting = undefined;
      endless = false;
      emit(origin, "stop");
    } else if (playing) {
      anchor = { beat: beat(), time: clock() };
      playing = false;
      endless = false;
      emit(origin, "stop");
    }
    return where();
  };

  const countdown = (): Countdown | undefined =>
    counting && {
      bar: counting.bar,
      beat: counting.beat,
      beats: counting.beats,
      left: Math.max(
        0,
        counting.beats * (1 - (clock() - counting.start) / counting.seconds)
      ),
    };

  const countInNamed = () =>
    countIn.on
      ? `${countIn.bars} ${countIn.bars === 1 ? "bar" : "bars"}`
      : "off";
  const setCountIn = (
    on?: unknown,
    origin: ChangeOrigin = {}
  ): ModelCallResult => {
    const bars = COUNT_IN_BARS.find((each) => each === on);
    if (!(on === undefined || typeof on === "boolean" || bars)) {
      return {
        error: `The count-in is switched with true or false, given a length of ${COUNT_IN_BARS.join(", ")} bars, or the other way round with nothing. ${JSON.stringify(on)} is not.`,
        ok: false,
      };
    }
    const next = bars
      ? { bars, on: true }
      : { ...countIn, on: typeof on === "boolean" ? on : !countIn.on };
    if (next.on !== countIn.on || next.bars !== countIn.bars) {
      countIn = next;
      emit(origin, "countIn");
    }
    return { countIn: countInNamed(), ok: true };
  };

  const seek = (position: unknown, origin: ChangeOrigin = {}) => {
    const to = parse(position);
    if (to === undefined) {
      return { error: positionError(position), ok: false as const };
    }
    anchor = { beat: to, time: clock() };
    emit(origin, "seek");
    return where();
  };

  const setLoop = (
    start: unknown,
    end?: unknown,
    origin: ChangeOrigin = {}
  ): ModelCallResult => {
    if (start === false || start === "off") {
      anchor = { beat: beat(), time: clock() };
      loop = { ...loop, on: false };
      emit(origin, "loop");
      return { loop: "off", ok: true };
    }
    const from = parse(start);
    const to = parse(end);
    if (from === undefined || to === undefined) {
      return {
        error: `loop takes a start and an end. ${positionError(from === undefined ? start : end)} Or false, to stop looping.`,
        ok: false,
      };
    }
    if (to <= from) {
      return {
        error: `The loop's end, ${nameOf(to)}, must come after its start, ${nameOf(from)}.`,
        ok: false,
      };
    }
    anchor = { beat: beat(), time: clock() };
    loop = { end: to, on: true, start: from };
    emit(origin, "loop");
    return { loop: `${nameOf(from)} to ${nameOf(to)}`, ok: true };
  };

  const moveLoop = (
    start: number,
    end: number,
    origin: ChangeOrigin = {}
  ): ModelCallResult => {
    if (!(start >= 0 && end > start)) {
      return {
        error: `The loop's end, ${nameOf(end)}, must come after its start, ${nameOf(start)}.`,
        ok: false,
      };
    }
    if (start !== loop.start || end !== loop.end) {
      anchor = { beat: beat(), time: clock() };
      loop = { ...loop, end, start };
      emit(origin, "loop");
    }
    return { loop: `${nameOf(start)} to ${nameOf(end)}`, ok: true };
  };

  const punchNamed = () => {
    if (punch.in && punch.out) {
      return "in and out";
    }
    if (punch.in) {
      return "in";
    }
    return punch.out ? "out" : "off";
  };

  const setPunch = (
    edge: unknown,
    on?: unknown,
    origin: ChangeOrigin = {}
  ): ModelCallResult => {
    if (edge !== "in" && edge !== "out") {
      return {
        error: `punch takes "in" or "out", then true or false. ${JSON.stringify(edge)} is neither.`,
        ok: false,
      };
    }
    if (on !== undefined && typeof on !== "boolean") {
      return {
        error: `punch ${edge} is switched with true or false, or the other way round with nothing. ${JSON.stringify(on)} is not.`,
        ok: false,
      };
    }
    const next = on ?? !punch[edge];
    if (next !== punch[edge]) {
      punch = { ...punch, [edge]: next };
      emit(origin, "punch");
    }
    return { ok: true, punch: punchNamed() };
  };

  /** A switch of the transport, named `key` to an agent: `on` given, or the other way round. */
  const switchOf =
    (
      name: string,
      key: string,
      get: () => boolean,
      set: (on: boolean) => void
    ) =>
    (on?: unknown, origin: ChangeOrigin = {}): ModelCallResult => {
      if (on !== undefined && typeof on !== "boolean") {
        return {
          error: `The ${name} is switched with true or false, or the other way round with nothing. ${JSON.stringify(on)} is not.`,
          ok: false,
        };
      }
      const next = on ?? !get();
      if (next !== get()) {
        set(next);
        emit(origin, key);
      }
      return { [key]: next ? "on" : "off", ok: true };
    };
  const setMetronome = switchOf(
    "metronome",
    "metronome",
    () => metronome,
    (on) => {
      metronome = on;
    }
  );
  const setAutomationArm = switchOf(
    "automation arm",
    "automationArm",
    () => automationArm,
    (on) => {
      automationArm = on;
    }
  );

  // A change of the tempi while playing keeps the position where it is: re-anchored there.
  meter?.subscribe((change) => {
    if (change.type === "change" && playing) {
      const now = clock();
      const before = (change.previous as MeterValue).tempi;
      anchor = { beat: beatAt(now, undefined, before), time: now };
    }
    watchEnd();
  });

  // A new tempo keeps the position where it is: re-anchored at the old tempo.
  tempo.subscribe((change) => {
    if (change.type === "change") {
      const now = clock();
      anchor = { beat: beatAt(now, change.previous as number), time: now };
    } else if (state.bpm !== change.value) {
      emit({ reason: change.reason, source: change.source }, "tempo");
    }
  });

  const read = () => ({
    automationArm: automationArm ? "on" : "off",
    bpm: tempo.get(),
    countIn: countInNamed(),
    ...(counting
      ? { counting: `${Math.ceil(countdown()?.left ?? 0)} beats left` }
      : {}),
    loop: loop.on ? `${nameOf(loop.start)} to ${nameOf(loop.end)}` : "off",
    metronome: metronome ? "on" : "off",
    playing,
    position: nameOf(beat()),
    punch: punchNamed(),
    signature: meter
      ? meter.signatureAt(beat())
      : `${signature.beatsPerBar}/${signature.beatUnit}`,
  });

  return {
    automationArm: setAutomationArm,
    agent: {
      actions: [
        "play",
        "stop",
        "seek",
        "loop",
        "punch",
        "metronome",
        "countIn",
        "automationArm",
        "tempo",
      ],
      call: (action, args, origin) => {
        if (action === "play") {
          return play(origin);
        }
        if (action === "stop") {
          return stop(origin);
        }
        if (action === "seek") {
          return seek(args[0], origin);
        }
        if (action === "loop") {
          return setLoop(args[0], args[1], origin);
        }
        if (action === "punch") {
          return setPunch(args[0], args[1], origin);
        }
        if (action === "metronome") {
          return setMetronome(args[0], origin);
        }
        if (action === "countIn") {
          return setCountIn(args[0], origin);
        }
        if (action === "automationArm") {
          return setAutomationArm(args[0], origin);
        }
        const result = tempo.set(args[0], origin);
        return result.ok
          ? { ...result, ok: true }
          : { error: result.error, ok: false };
      },
      component: "transport",
      read,
    },
    beat,
    confirm: options.confirm,
    countdown,
    countIn: setCountIn,
    id: options.id ?? "transport",
    label: options.label ?? "Transport",
    loop: setLoop,
    metronome: setMetronome,
    moveLoop,
    nameOf,
    parse,
    play,
    punch: setPunch,
    seek,
    state: () => state,
    stop,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tempo,
    turns,
  };
}

/** The loop's edges, in beats. */
export interface LoopEdges {
  end: number;
  start: number;
}

/** The loop's edges as a history keeps them: a move of them is a step of undo, a drag of them one at its end. */
export interface LoopModel {
  /** Opens a drag of the edges: it commits once, at `end`. Says whether it opened one: `false` when one was open. */
  begin: (origin?: ChangeOrigin) => boolean;
  /** Drops the drag: the edges back where it began, and no commit. */
  cancel: () => void;
  /** Closes the drag, and commits it when the edges moved. */
  end: () => void;
  get: () => LoopEdges;
  readonly id: string;
  readonly label: string;
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/**
 * The transport's loop as a model a history tracks: each move of its edges,
 * by a person, an agent or a time command, is a step of undo, a drag of them
 * one at its end. Switched on or off it is none, and an undo puts the edges
 * back with the loop on or off as it is.
 */
export function loopOf(transport: Transport): LoopModel {
  const listeners = new Set<(change: ModelChange) => void>();
  const edgesOf = ({ end, start }: Loop): LoopEdges => ({ end, start });
  let edges = edgesOf(transport.state().loop);
  let gesture:
    | { origin: { reason: string; source: Source }; start: LoopEdges }
    | undefined;
  /** While a drag dropped puts its edges back: told, never committed. */
  let dropping = false;
  transport.subscribe((change) => {
    const { loop } = transport.state();
    if (
      change.type !== "commit" ||
      (loop.start === edges.start && loop.end === edges.end)
    ) {
      return;
    }
    const previous = edges;
    edges = edgesOf(loop);
    const told = { previous, reason: change.reason, source: change.source };
    for (const listener of listeners) {
      listener({
        ...told,
        gesture: gesture !== undefined,
        type: "change",
        value: edges,
      });
      if (!(gesture || dropping)) {
        listener({ ...told, type: "commit", value: edges });
      }
    }
  });
  return {
    begin: (origin = {}) => {
      if (gesture) {
        return false;
      }
      gesture = {
        origin: {
          reason: origin.reason ?? "drag",
          source: origin.source ?? "programmatic",
        },
        start: edges,
      };
      return true;
    },
    cancel: () => {
      const ended = gesture;
      gesture = undefined;
      if (
        ended &&
        (ended.start.start !== edges.start || ended.start.end !== edges.end)
      ) {
        dropping = true;
        try {
          transport.moveLoop(ended.start.start, ended.start.end, {
            reason: "cancel",
            source: ended.origin.source,
          });
        } finally {
          dropping = false;
        }
      }
    },
    end: () => {
      const ended = gesture;
      gesture = undefined;
      if (ended && ended.start !== edges) {
        for (const listener of listeners) {
          listener({
            ...ended.origin,
            previous: ended.start,
            type: "commit",
            value: edges,
          });
        }
      }
    },
    get: () => edges,
    id: `${transport.id}-loop`,
    label: "Loop",
    set: (value, origin = {}) => {
      const { end, start } = (value ?? {}) as Partial<LoopEdges>;
      return typeof start === "number" && typeof end === "number"
        ? transport.moveLoop(start, end, origin)
        : { error: "A loop's edges are { start, end }, in beats.", ok: false };
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/**
 * Calls `write` with the position, as bars.beats.sixteenths and in beats, on
 * every frame while the transport plays and once on each change, for a
 * readout or a playhead to draw with no framework render. Returns how to stop.
 */
export function watchPosition(
  transport: Transport,
  write: (position: string, beat: number) => void
) {
  let frame = 0;
  const draw = () => {
    const beat = transport.beat();
    write(transport.nameOf(beat), beat);
    frame = transport.state().playing ? requestAnimationFrame(draw) : 0;
  };
  const restart = () => {
    cancelAnimationFrame(frame);
    draw();
  };
  draw();
  const stop = transport.subscribe(restart);
  return () => {
    stop();
    cancelAnimationFrame(frame);
  };
}

/** The position as a source a playhead reads every frame: what a Timeline's `source` takes. */
export function positionSourceOf(transport: Transport) {
  return {
    getSnapshot: transport.beat,
    subscribe: (listener: () => void) =>
      watchPosition(transport, () => listener()),
  };
}

/**
 * The transport as a `Player`, for a transport bar that drives one: its
 * position in seconds through the tempo and the meter's tempo changes, how
 * long `length` beats last, play and pause as its own play and stop. A
 * change of the meter is heard as one of the player: its length and its
 * tempi change how long it lasts.
 */
export function playerOfTransport(
  transport: Transport,
  {
    length,
    meter,
  }: {
    /** The arrangement's length, in beats: a meter's `length`, read each time. */
    length: number | (() => number);
    meter?: Pick<Meter, "beatAtSeconds" | "secondsAt"> &
      Partial<Pick<Meter, "subscribe">>;
  }
): Player {
  const bpm = () => transport.tempo.get() as number;
  const seconds = (beat: number) =>
    meter ? meter.secondsAt(beat, bpm()) : (beat * 60) / bpm();
  return {
    get duration() {
      return seconds(typeof length === "number" ? length : length());
    },
    pause: () => {
      transport.stop({ source: "user" });
    },
    play: () => {
      transport.play({ source: "user" });
    },
    get playing() {
      return transport.state().playing;
    },
    subscribe: (listener) => {
      const stops = [
        transport.subscribe(listener),
        meter?.subscribe?.(listener),
      ];
      return () => {
        for (const stop of stops) {
          stop?.();
        }
      };
    },
    get time() {
      return seconds(transport.beat());
    },
    set time(to: number) {
      const at = meter ? meter.beatAtSeconds(to, bpm()) : (to * bpm()) / 60;
      transport.seek(at, { source: "user" });
    },
  };
}
