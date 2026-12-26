import { DEFAULT_TEMPO, secondsPerBeat, type Tempo } from "@/lib/engine/time";
import {
  quartersAtSeconds,
  secondsAt,
  sectionsOf,
  type TimelineTempoChange,
} from "@/components/audio-ui/timeline/meter";
import type { Meter, MeterValue } from "../meter";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import {
  type ChangeOrigin,
  createParameter,
  type Parameter,
} from "../parameter";
import { type Places, POSITION_TAKES, placesOf } from "../time";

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

/** A count-in as the transport holds it while it goes on: what it counts, who asked it, when it begins and how long it lasts, on the clock, and the timer that plays at its end. */
export interface CountingIn {
  bar: number;
  beat: number;
  beats: number;
  origin: ChangeOrigin;
  seconds: number;
  start: number;
  timer: ReturnType<typeof setTimeout>;
}

/**
 * What the transport's run is: stopped, counting a count-in before it plays,
 * or playing. Counting or playing, it is `endless` when it plays on past the
 * arrangement's end until it stops, as a recording asks.
 */
export type TransportRun =
  | { kind: "stopped" }
  | { count: CountingIn; endless: boolean; kind: "counting" }
  | { endless: boolean; kind: "playing" };

const STOPPED: TransportRun = { kind: "stopped" };

/** The run `play` makes: stopped, it counts in first with `countIn`, the count from `count`, and plays at once otherwise; counting or playing, it goes on, endless once either asked it. */
export function runOnPlay(
  run: TransportRun,
  how: { countIn: boolean; endless: boolean },
  count: () => CountingIn
): TransportRun {
  if (run.kind === "stopped") {
    return how.countIn
      ? { count: count(), endless: how.endless, kind: "counting" }
      : { endless: how.endless, kind: "playing" };
  }
  return how.endless && !run.endless ? { ...run, endless: true } : run;
}

/** The run once its count-in ends: it plays, endless as it counted. */
export function runOnCounted(run: TransportRun): TransportRun {
  return run.kind === "counting"
    ? { endless: run.endless, kind: "playing" }
    : run;
}

/** The run at the arrangement's end: playing to it, it stops there; endless, it goes on. */
export function runAtEnd(run: TransportRun): TransportRun {
  return run.kind === "playing" && !run.endless ? STOPPED : run;
}

/** The run once what made it endless is over: it stops at the arrangement's end again. */
export function runBounded(run: TransportRun): TransportRun {
  return run.kind !== "stopped" && run.endless
    ? { ...run, endless: false }
    : run;
}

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

const sameState = (one: TransportState, other: TransportState) =>
  (Object.keys(one) as (keyof TransportState)[]).every(
    (key) => one[key] === other[key]
  );

export interface Transport {
  readonly agent: AgentFace;
  /** Switches the automation arm, which makes a control moved while recording write its lane: `on` given, or the other way round. */
  automationArm: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** The position in beats from the start, now: read it per frame, it is never pushed. */
  beat: () => number;
  /** The tempo the position runs at, now: the tempo's, or the one committed last on a transport that waits for it (`createTransport`'s `tempoOnCommit`). */
  bpm: () => number;
  /** Now, in seconds, on the clock it runs on: what times something that follows it. */
  clock: () => number;
  readonly confirm?: string;
  /** The count-in going on, now, `undefined` when none is: read it per frame. */
  countdown: () => Countdown | undefined;
  /** Switches the count-in a recording plays first: `true` or `false`, a length in bars (1, 2 or 4) that switches it on, or the other way round with nothing. */
  countIn: (on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** How long a play, or the count-in before it, still waits where it begins, in seconds: 0 once it goes. */
  held: () => number;
  /**
   * Makes a play wait where it begins, `seconds` from now, and says whether it
   * does: what plays it asks this for the time its sound takes to be heard, so
   * it is heard from its first moment, the position leaving with it. A
   * count-in waits the same way before its first beat. Asked as either begins,
   * or as a play begins again where it is moved to, by what listens to it, and
   * again while it still waits. One on its way is not held, nor a play after a
   * count-in, which gave its beat.
   */
  hold: (seconds: number) => boolean;
  readonly id: string;
  readonly label: string;
  /** Loops between two positions, or stops looping with `false`. */
  loop: (
    start: unknown,
    end?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Puts the start marker at a position: where a play starts and, on a transport that `returns`, where a stop goes back to. Stopped, the position goes there; playing, it plays on. */
  mark: (position: unknown, origin?: ChangeOrigin) => ModelCallResult;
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
   * `counting`, and plays when it ends, from the moment it was due. With
   * `resume`, it plays from where the last play stopped instead, on a
   * transport that `returns`.
   */
  play: (
    origin?: ChangeOrigin,
    options?: { countIn?: boolean; endless?: boolean; resume?: boolean }
  ) => ModelCallResult;
  /** Where its play began while it plays, or where it stands while stopped: what a player starts from, the moment before it heard of the play included. */
  playedFrom: () => number;
  /** Where its play had come when it last stopped, or was moved as it played: the position is elsewhere by the time it is heard of. */
  playedTo: () => number;
  /** Switches punch in or out, at the loop's edges: `on` given, or the other way round. */
  punch: (
    edge: unknown,
    on?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Whether a stop goes back to the start marker (`createTransport`'s `returns`). */
  readonly returns?: boolean;
  seek: (position: unknown, origin?: ChangeOrigin) => ModelCallResult;
  state: () => TransportState;
  stop: (origin?: ChangeOrigin) => ModelCallResult;
  /** Ends the endless play a `play` with `endless` began: it stops at the arrangement's end again, or at once, where it is, when it is past it already. What a recording's end asks. */
  stopAtEnd: (origin?: ChangeOrigin) => ModelCallResult;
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
    /** A stop goes back to the start marker, as an arrangement plays: where the position was put while stopped, or `mark` put it. Without it, a stop holds where it is. */
    returns?: boolean;
    tempo?: Tempo;
    /** The position runs at a tempo once it is committed, as an arrangement's player plays it: one being dragged moves nothing until it is let go. Without it, the position runs at the tempo as it is dragged, as a pattern's steps are played. */
    tempoOnCommit?: boolean;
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
  /** The tempo committed last. */
  let committed = tempo.get() as number;
  const bpmNow = () =>
    options.tempoOnCommit ? committed : (tempo.get() as number);
  /** Stopped, counting in or playing: the one thing the play button, the position and the count-in read. */
  let run: TransportRun = STOPPED;
  let anchor = { beat: 0, time: clock() };
  /** The start marker, and where the last play had come when it stopped, or was moved. */
  let marker = 0;
  let playedTo = 0;
  /** Where a stop at `at` leaves the position. */
  const stopsAt = (at: number) => {
    playedTo = at;
    return options.returns ? marker : at;
  };
  let loop: Loop = { end: signature.beatsPerBar * 4, on: false, start: 0 };
  let punch: Punch = { in: false, out: false };
  let metronome = false;
  let automationArm = false;
  let countIn: CountIn = { bars: 1, on: false };
  const stateNow = (): TransportState => ({
    automationArm,
    bpm: bpmNow(),
    countIn,
    counting: run.kind === "counting",
    loop,
    metronome,
    playing: run.kind === "playing",
    punch,
  });
  let state: TransportState = stateNow();
  const listeners = new Set<(change: ModelChange) => void>();

  const tempoNow = (bpm = bpmNow()): Tempo => ({
    ...signature,
    bpm,
  });

  /** The arrangement's end, in beats: the meter's length; none without a meter, or played endless. */
  const endOf = () =>
    run.kind !== "stopped" && run.endless ? undefined : meter?.length?.();

  /** How far it has gone since its anchor, in beats through the tempi, before the loop brings it back. */
  const runAt = (
    now: number,
    bpm?: number,
    tempi: readonly TimelineTempoChange[] | undefined = meter?.get().tempi
  ) => {
    // Never before where it plays from: a count-in's timer may come a hair before the clock says.
    const elapsed = Math.max(0, now - anchor.time);
    const at = bpm ?? bpmNow();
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
    if (run.kind !== "playing") {
      return anchor.beat;
    }
    const gone = runAt(now, bpm, tempi);
    const length = loop.end - loop.start;
    if (loop.on && length > 0 && anchor.beat < loop.end && gone >= loop.end) {
      return loop.start + ((gone - loop.start) % length);
    }
    // It goes no further than the arrangement's end.
    const end = endOf();
    return end !== undefined && anchor.beat < end ? Math.min(gone, end) : gone;
  };
  const beat = () => beatAt(clock());
  /** Whether a play or a count-in is beginning: while its listeners hear of it, who may have it wait. */
  let beginning = false;
  const held = () => {
    if (run.kind === "stopped") {
      return 0;
    }
    const begins = run.kind === "counting" ? run.count.start : anchor.time;
    return Math.max(0, begins - clock());
  };
  const hold = (seconds: number) => {
    if (run.kind === "stopped" || !(beginning || held() > 0)) {
      return false;
    }
    const time = clock() + seconds;
    if (run.kind === "counting") {
      clearTimeout(run.count.timer);
      run = { ...run, count: countAt(time, run.count) };
    } else {
      anchor = { ...anchor, time };
    }
    return true;
  };
  /** Anchored where it is, at `now`: what changes from here on starts from it, a play that waits still waiting. */
  const anchorAt = (at: number, now = clock()) => {
    anchor = {
      beat: at,
      time: run.kind === "playing" ? Math.max(now, anchor.time) : now,
    };
  };
  const turns = () => {
    const length = loop.end - loop.start;
    if (
      !(run.kind === "playing" && loop.on) ||
      length <= 0 ||
      anchor.beat >= loop.end
    ) {
      return 0;
    }
    const gone = runAt(clock());
    return gone < loop.end ? 0 : Math.floor((gone - loop.start) / length);
  };

  const places = meter ?? placesOf(signature);
  const { nameOf, parse } = places;

  // Playing on to the end, it stops there: a timer set for when it comes, set again at each change.
  let ending: ReturnType<typeof setTimeout> | undefined;
  const reachEnd = () => {
    ending = undefined;
    const end = endOf();
    if (run.kind !== "playing" || end === undefined) {
      return;
    }
    if (beat() < end - AT_END) {
      watchEnd();
      return;
    }
    anchor = { beat: run.endless ? end : stopsAt(end), time: clock() };
    run = runAtEnd(run);
    emit({ reason: "end", source: "programmatic" }, "end");
  };
  const watchEnd = () => {
    clearTimeout(ending);
    ending = undefined;
    const end = endOf();
    const looping = loop.on && loop.end > loop.start && anchor.beat < loop.end;
    if (run.kind !== "playing" || end === undefined || looping) {
      return;
    }
    const at = bpmNow();
    const tempi = meter?.get().tempi ?? [];
    const left = secondsAt(end, at, tempi) - secondsAt(beat(), at, tempi);
    ending = setTimeout(reachEnd, Math.max(0, left * 1000));
  };

  const emit = (origin: ChangeOrigin, reason: string) => {
    const previous = state;
    const next = stateNow();
    // The same object while nothing in it changed, as for a seek: a view that reads it renders for what it shows alone.
    state = sameState(previous, next) ? previous : next;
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

  /** Tells of a play or a count-in that begins, or of a play that begins again elsewhere. */
  const begin = (origin: ChangeOrigin, reason: string) => {
    beginning = true;
    emit(origin, reason);
    beginning = false;
  };

  const positionError = (asked: unknown) =>
    `${POSITION_TAKES} ${JSON.stringify(asked)} is not.`;

  const where = () => ({
    ...(run.kind === "counting" ? { counting: true } : {}),
    ok: true as const,
    playing: run.kind === "playing",
    position: nameOf(beat()),
  });

  /** The count-in ended: it plays from the moment it was due, a page's timer coming late or not. */
  const counted = () => {
    if (run.kind !== "counting") {
      return;
    }
    const { count } = run;
    anchor = { beat: anchor.beat, time: count.start + count.seconds };
    run = runOnCounted(run);
    emit(count.origin, "play");
  };
  /** A count-in that begins at `start` on the clock, its timer playing at its end. */
  const countAt = (
    start: number,
    count: Omit<CountingIn, "start" | "timer">
  ): CountingIn => ({
    ...count,
    start,
    timer: setTimeout(counted, (start - clock() + count.seconds) * 1000),
  });
  /** The count-in to count before playing from `from`: its bars of the signature and at the tempo there. */
  const countFrom = (from: number, origin: ChangeOrigin): CountingIn => {
    const signatures = meter?.get().signatures ?? [];
    const section = sectionsOf(signatures[0] ?? signature, signatures).findLast(
      (each) => each.at <= from + AT_END
    );
    const bar = section?.beatsPerBar ?? signature.beatsPerBar;
    const length = section?.beat ?? 4 / signature.beatUnit;
    const beats = countIn.bars * bar;
    const at = bpmNow();
    const tempi = meter?.get().tempi ?? [];
    const seconds =
      secondsAt(from + beats * length, at, tempi) - secondsAt(from, at, tempi);
    const start = clock();
    anchor = { beat: from, time: start };
    return countAt(start, { bar, beat: length, beats, origin, seconds });
  };

  const play = (
    origin: ChangeOrigin = {},
    how: { countIn?: boolean; endless?: boolean; resume?: boolean } = {}
  ) => {
    const was = run;
    const endless = how.endless === true;
    if (was.kind === "stopped" && how.resume) {
      anchor = { ...anchor, beat: playedTo };
    }
    // Played from the end, it starts again from the start; endless, from where it is.
    const end = endless ? undefined : endOf();
    const from =
      end !== undefined && anchor.beat >= end - AT_END ? 0 : anchor.beat;
    run = runOnPlay(
      was,
      { countIn: how.countIn === true && countIn.on, endless },
      () => countFrom(from, origin)
    );
    if (was.kind !== "stopped") {
      // Endless now, it has no end to stop at.
      watchEnd();
    } else if (run.kind === "counting") {
      begin(origin, "countIn");
    } else {
      anchor = { beat: from, time: clock() };
      begin(origin, "play");
    }
    return where();
  };

  const stop = (origin: ChangeOrigin = {}) => {
    if (run.kind === "counting") {
      // The count-in stopped: it plays nothing.
      clearTimeout(run.count.timer);
      run = STOPPED;
      emit(origin, "stop");
    } else if (run.kind === "playing") {
      anchor = { beat: stopsAt(beat()), time: clock() };
      run = STOPPED;
      emit(origin, "stop");
    }
    return where();
  };

  const stopAtEnd = (origin: ChangeOrigin = {}) => {
    if (run.kind === "stopped" || !run.endless) {
      return where();
    }
    // Where it is, before the end holds it back.
    const now = beat();
    run = runBounded(run);
    const end = endOf();
    if (run.kind === "playing" && end !== undefined && now >= end - AT_END) {
      // Past the end already, as a recording goes: it stops there, where it is.
      anchor = { beat: stopsAt(now), time: clock() };
      run = STOPPED;
      emit(origin, "stop");
    } else {
      watchEnd();
    }
    return where();
  };

  const countdown = (): Countdown | undefined => {
    if (run.kind !== "counting") {
      return;
    }
    const { count } = run;
    return {
      bar: count.bar,
      beat: count.beat,
      beats: count.beats,
      // All of them while it still waits to begin.
      left: Math.min(
        count.beats,
        Math.max(0, count.beats * (1 - (clock() - count.start) / count.seconds))
      ),
    };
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
    if (run.kind === "stopped") {
      marker = to;
    } else if (run.kind === "playing") {
      playedTo = beat();
    }
    anchor = { beat: to, time: clock() };
    if (run.kind === "counting") {
      // The count goes on, on its beat.
      emit(origin, "seek");
    } else {
      begin(origin, "seek");
    }
    return where();
  };

  const mark = (position: unknown, origin: ChangeOrigin = {}) => {
    const to = parse(position);
    if (to === undefined) {
      return { error: positionError(position), ok: false as const };
    }
    marker = to;
    return run.kind === "stopped" && to !== anchor.beat
      ? seek(to, origin)
      : where();
  };

  const setLoop = (
    start: unknown,
    end?: unknown,
    origin: ChangeOrigin = {}
  ): ModelCallResult => {
    if (start === false || start === "off") {
      anchorAt(beat());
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
    anchorAt(beat());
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
      anchorAt(beat());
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
    if (change.type === "change" && run.kind === "playing") {
      const now = clock();
      const before = (change.previous as MeterValue).tempi;
      anchorAt(beatAt(now, undefined, before), now);
    }
    watchEnd();
  });

  // A new tempo keeps the position where it is: re-anchored at the old tempo.
  tempo.subscribe(({ previous, reason, source, type, value }) => {
    if (type === (options.tempoOnCommit ? "commit" : "change")) {
      const now = clock();
      const before = options.tempoOnCommit ? committed : (previous as number);
      anchorAt(beatAt(now, before), now);
    }
    if (type === "commit") {
      committed = value as number;
      if (state.bpm !== value) {
        emit({ reason, source }, "tempo");
      }
    }
  });

  const read = () => ({
    automationArm: automationArm ? "on" : "off",
    bpm: tempo.get(),
    countIn: countInNamed(),
    ...(run.kind === "counting"
      ? { counting: `${Math.ceil(countdown()?.left ?? 0)} beats left` }
      : {}),
    // It plays on past the arrangement's end until it stops, as a recording asks.
    ...(run.kind !== "stopped" && run.endless ? { endless: true } : {}),
    loop: loop.on ? `${nameOf(loop.start)} to ${nameOf(loop.end)}` : "off",
    metronome: metronome ? "on" : "off",
    playing: run.kind === "playing",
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
    bpm: bpmNow,
    clock,
    confirm: options.confirm,
    countdown,
    countIn: setCountIn,
    held,
    hold,
    id: options.id ?? "transport",
    label: options.label ?? "Transport",
    loop: setLoop,
    mark,
    returns: options.returns === true,
    metronome: setMetronome,
    moveLoop,
    nameOf,
    parse,
    play,
    playedFrom: () => anchor.beat,
    playedTo: () => playedTo,
    punch: setPunch,
    seek,
    state: () => state,
    stop,
    stopAtEnd,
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

/** The step the transport plays, steps of `step` beats from the start, as a step grid's `source` reads it every frame: none (-1) while it is stopped. */
export function stepSourceOf(transport: Transport, step: number) {
  return {
    getSnapshot: () =>
      transport.state().playing ? transport.beat() / step : -1,
    subscribe: (listener: () => void) =>
      watchPosition(transport, () => listener()),
  };
}

/**
 * What a transport reads of whatever plays, and asks of it: a subset of the
 * web's own media element, so a native `<audio>`, audio.js's `<audio-sound>`
 * or an engine of an app's own all fit it with no framework involved.
 */
export interface Player {
  /** How long it is, in seconds; 0 until it has something to play. */
  readonly duration: number;
  /** Whether it is muted, its volume kept, as a media element's `muted`; left out where it cannot be. */
  muted?: boolean;
  pause: () => void;
  play: () => void;
  /** Whether it is playing now. */
  readonly playing: boolean;
  /** Tells `listener` when `playing`, `time`, `duration` or `muted` may have changed, until the returned function is called. */
  subscribe: (listener: () => void) => () => void;
  /** Where it is, in seconds. Set it to go elsewhere. */
  time: number;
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