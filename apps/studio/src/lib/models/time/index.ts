import { barsBeatsAt, secondsPerBeat, type Tempo } from "@/lib/engine/time";

const BARS_TEXT = /^\s*(\d+)(?:\.(\d+))?(?:\.(\d+))?\s*$/;
const FRACTION_TEXT = /^\s*(\d+)\s*\/\s*(\d+)\s*$/;

/** A meter: beats in a bar, and the note value of a beat. */
export type Signature = Pick<Tempo, "beatsPerBar" | "beatUnit">;

/** A position in beats as bars, beats and sixteenths, each from one: `"3.2.1"`. */
export function barsOf(beat: number, signature: Signature) {
  const tempo = { ...signature, bpm: 60 };
  const {
    bar,
    beat: inBar,
    sixteenth,
  } = barsBeatsAt(beat * secondsPerBeat(tempo), tempo);
  return `${bar}.${inBar}.${sixteenth}`;
}

/** The beats a position names: `"3.2.1"`, `"3.2"` or `"3"` in bars, or a number of beats from the start. */
export function beatsAt(
  position: unknown,
  signature: Signature
): number | undefined {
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
  const sixteenthsPerBeat = 16 / signature.beatUnit;
  if (
    bar < 1 ||
    inBar < 1 ||
    inBar > signature.beatsPerBar ||
    sixteenth < 1 ||
    sixteenth > sixteenthsPerBeat
  ) {
    return;
  }
  return (
    (bar - 1) * signature.beatsPerBar +
    (inBar - 1) +
    (sixteenth - 1) / sixteenthsPerBeat
  );
}

/** The beats a length names: a note value such as `"1/16"`, or a number of beats. */
export function beatsLong(
  length: unknown,
  signature: Signature
): number | undefined {
  if (typeof length === "number") {
    return Number.isFinite(length) && length > 0 ? length : undefined;
  }
  if (typeof length !== "string") {
    return;
  }
  const match = FRACTION_TEXT.exec(length);
  if (!match) {
    return;
  }
  const [over, under] = [Number(match[1]), Number(match[2])];
  return over > 0 && under > 0
    ? (over / under) * signature.beatUnit
    : undefined;
}

/** A length in beats as the note value it is, `"1/16"`, or as beats. */
export function noteValueOf(beats: number, signature: Signature) {
  const whole = beats / signature.beatUnit;
  const under = Math.round(1 / whole);
  return Math.abs(1 / under - whole) < 1e-9 ? `1/${under}` : `${beats} beats`;
}

export const POSITION_TAKES =
  'A position is bars.beats.sixteenths, such as "5.1.1", or beats from the start, such as 16.';
export const LENGTH_TAKES =
  'A length is a note value, such as "1/16", or beats, such as 0.25.';

/** What names a place in bars and finds it again: a signature's bars, or a meter's through its changes, up to the arrangement's length. */
export interface Places {
  /** The arrangement's length in beats, now: a meter's, which a time command changes. Without it, the places go on. */
  length?: () => number;
  /** A position in beats as bars, beats and sixteenths: `"3.2.1"`. */
  nameOf: (beat: number) => string;
  /** The beats a text in bars or a number names, or `undefined`. */
  parse: (position: unknown) => number | undefined;
}

/** The places of one signature, from the start to the end. */
export const placesOf = (signature: Signature): Places => ({
  nameOf: (beat) => barsOf(beat, signature),
  parse: (position) => beatsAt(position, signature),
});

/**
 * Where `time` plays once swung on steps `step` long: the even steps stay,
 * the odd ones are pushed late by `amount` of a third of a step, and the time
 * between moves in a straight line, so no two notes ever change places.
 */
export function swungTime(time: number, step: number, amount: number): number {
  if (amount <= 0 || step <= 0) {
    return time;
  }
  const phase = (time / step) % 2;
  return time + ((amount * step) / 3) * (phase <= 1 ? phase : 2 - phase);
}