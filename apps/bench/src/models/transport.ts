import {
  barsBeatsAt,
  DEFAULT_TEMPO,
  secondsPerBeat,
  type Tempo,
} from "@/lib/engine/time";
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

const BARS_TEXT = /^\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?\s*$/;

/** Where the loop runs, in beats from the start, and whether it does. */
export interface Loop {
  end: number;
  on: boolean;
  start: number;
}

/** What the transport is doing, as its listeners and an agent read it. */
export interface TransportState {
  bpm: number;
  loop: Loop;
  playing: boolean;
}

export interface Transport {
  readonly agent: AgentFace;
  /** The position in beats from the start, now: read it per frame, it is never pushed. */
  beat: () => number;
  readonly confirm?: string;
  readonly id: string;
  readonly label: string;
  /** Loops between two positions, or stops looping with `false`. */
  loop: (
    start: unknown,
    end?: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** A position in beats as bars, beats and sixteenths: `"3.2.1"`. */
  nameOf: (beat: number) => string;
  /** The beats a text or a number names, or `undefined`. */
  parse: (position: unknown) => number | undefined;
  play: (origin?: ChangeOrigin) => ModelCallResult;
  seek: (position: unknown, origin?: ChangeOrigin) => ModelCallResult;
  state: () => TransportState;
  stop: (origin?: ChangeOrigin) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** The tempo, a parameter a BPM field binds to. */
  readonly tempo: Parameter;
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
    tempo?: Tempo;
  } = {}
): Transport {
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
  let state: TransportState = { bpm: signature.bpm, loop, playing };
  const listeners = new Set<(change: ModelChange) => void>();

  const tempoNow = (bpm = tempo.get() as number): Tempo => ({
    ...signature,
    bpm,
  });

  const beatAt = (now: number, bpm?: number) => {
    if (!playing) {
      return anchor.beat;
    }
    const run =
      anchor.beat + (now - anchor.time) / secondsPerBeat(tempoNow(bpm));
    const length = loop.end - loop.start;
    if (loop.on && length > 0 && anchor.beat < loop.end && run >= loop.end) {
      return loop.start + ((run - loop.start) % length);
    }
    return run;
  };
  const beat = () => beatAt(clock());

  const nameOf = (at: number) => {
    const {
      bar,
      beat: inBar,
      sixteenth,
    } = barsBeatsAt(at * secondsPerBeat(tempoNow()), tempoNow());
    return `${bar}.${inBar}.${sixteenth}`;
  };

  const parse = (position: unknown): number | undefined => {
    if (typeof position === "number") {
      return Number.isFinite(position) && position >= 0 ? position : undefined;
    }
    if (typeof position !== "string") {
      return;
    }
    const match = BARS_TEXT.exec(position);
    if (!match) {
      return;
    }
    const [bar = 1, inBar = 1, sixteenth = 1] = match
      .slice(1)
      .map((part) => (part === undefined ? 1 : Number(part)));
    if (
      bar < 1 ||
      inBar < 1 ||
      inBar > signature.beatsPerBar ||
      sixteenth < 1
    ) {
      return;
    }
    const sixteenthsPerBeat = 16 / signature.beatUnit;
    return (
      (bar - 1) * signature.beatsPerBar +
      (inBar - 1) +
      (sixteenth - 1) / sixteenthsPerBeat
    );
  };

  const emit = (origin: ChangeOrigin, reason: string) => {
    const previous = state;
    state = { bpm: tempo.get() as number, loop, playing };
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
  };

  const positionError = (asked: unknown) =>
    `A position is bars.beats.sixteenths, such as "5.1.1", or beats from the start, such as 16. ${JSON.stringify(asked)} is not.`;

  const where = () => ({
    ok: true as const,
    playing,
    position: nameOf(beat()),
  });

  const play = (origin: ChangeOrigin = {}) => {
    if (!playing) {
      anchor = { beat: anchor.beat, time: clock() };
      playing = true;
      emit(origin, "play");
    }
    return where();
  };

  const stop = (origin: ChangeOrigin = {}) => {
    if (playing) {
      anchor = { beat: beat(), time: clock() };
      playing = false;
      emit(origin, "stop");
    }
    return where();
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
    bpm: tempo.get(),
    loop: loop.on ? `${nameOf(loop.start)} to ${nameOf(loop.end)}` : "off",
    playing,
    position: nameOf(beat()),
    signature: `${signature.beatsPerBar}/${signature.beatUnit}`,
  });

  return {
    agent: {
      actions: ["play", "stop", "seek", "loop", "tempo"],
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
    id: options.id ?? "transport",
    label: options.label ?? "Transport",
    loop: setLoop,
    nameOf,
    parse,
    play,
    seek,
    state: () => state,
    stop,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tempo,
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
