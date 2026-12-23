import {
  barLines,
  type MeterSection,
  placeAt,
  quartersAt,
  quartersAtSeconds,
  secondsAt,
  sectionsOf,
  type TimelineSignatureChange,
  type TimelineTempoChange,
  tempoAt,
} from "@/registry/primitives/timeline/meter";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import { type Places, POSITION_TAKES } from "../time";

/** The arrangement's signatures, its tempo changes and its length, in beats (quarter notes) from the start. */
export interface MeterValue {
  /** How long the arrangement is: a time command changes it, and an undo puts it back. */
  length: number;
  /** The first is the arrangement's own, at 0. */
  signatures: readonly TimelineSignatureChange[];
  /** The tempo from each place on; before the first, the transport's tempo. */
  tempi: readonly TimelineTempoChange[];
}

export type MeterKind = "signature" | "tempo";

export interface Meter extends Places {
  readonly agent: AgentFace;
  /** How long a bar is at a beat, in beats (quarter notes): 3.5 in 7/8. */
  barLengthAt: (beat: number) => number;
  /** The bar line after a beat (`1`) or before it (`-1`), among the same bars; `undefined` past the ends. */
  barLineFrom: (
    beat: number,
    direction: -1 | 1,
    moving?: number
  ) => number | undefined;
  /** The bar line nearest a beat; for a signature being moved from `moving`, among the bars of the meter without it. */
  barLineNear: (beat: number, moving?: number) => number;
  /** The beat `seconds` from the start reach: what `secondsAt` gives, turned round. */
  beatAtSeconds: (seconds: number, bpm: number) => number;
  readonly confirm?: string;
  get: () => MeterValue;
  readonly id: string;
  readonly label: string;
  /** The arrangement's length, in beats, now. */
  length: () => number;
  /** Moves the change of `kind` at a place to another: a signature to a bar line, a tempo anywhere after the start. */
  move: (
    kind: unknown,
    from: unknown,
    to: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Makes the tempo change at a place move evenly to the next one's, or hold until it: `on` given, or the other way round. */
  ramp: (at: unknown, on?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Takes off the change of `kind` at a place. The song's own signature stays: set another at 1.1.1. */
  remove: (
    kind: unknown,
    at: unknown,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** The seconds from the start to a beat, at `bpm` and through the tempo changes. */
  secondsAt: (beat: number, bpm: number) => number;
  /** Puts a value back, as a history does: a time command gives its length too. */
  set: (value: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Sets the signature from a bar line on: `"7/8"`; with `cut`, from inside a bar too, the bar it is in cut short there. */
  signature: (
    at: unknown,
    signature: unknown,
    origin?: ChangeOrigin,
    cut?: boolean
  ) => ModelCallResult;
  /** The signature at a beat, as `"7/8"`. */
  signatureAt: (beat: number) => string;

  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** Sets the tempo from a place after the start on, in quarter notes a minute. */
  tempo: (at: unknown, bpm: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** The tempo at a beat, `bpm` before the first change. */
  tempoAt: (beat: number, bpm: number) => number;
}

const SIGNATURE_TEXT = /^\s*(\d+)\s*\/\s*(\d+)\s*$/;
const DIGITS = /^\d+$/;
const BEAT_UNITS = [1, 2, 4, 8, 16];
const SAME_PLACE = 1e-6;
const MIN_BPM = 20;
const MAX_BPM = 999;

const named = ({ beatsPerBar, beatUnit }: TimelineSignatureChange) =>
  `${beatsPerBar}/${beatUnit}`;

/**
 * An arrangement's meter, with no framework and no DOM: its signatures, its
 * tempo changes and its length, in beats from the start. It names places in
 * bars through them, so the transport, the markers and the clips are read and
 * written in the bars a person sees; an agent sets, moves and takes them off
 * in bars too. The places go from the start to the length, which every model
 * given the meter as its places reads.
 */
export function createMeter(
  options: {
    confirm?: string;
    id?: string;
    label?: string;
    /** How long the arrangement is at first, in beats: a change stays inside it. */
    length: number;
    signature?: { beatsPerBar: number; beatUnit: number };
    signatures?: readonly TimelineSignatureChange[];
    tempi?: readonly TimelineTempoChange[];
  } = { length: 1 }
): Meter {
  const listeners = new Set<(change: ModelChange) => void>();
  const first = {
    at: 0,
    ...(options.signature ?? { beatUnit: 4, beatsPerBar: 4 }),
  };
  const byPlace = <T extends { at: number }>(list: readonly T[]) =>
    list.toSorted((a, b) => a.at - b.at);
  let value: MeterValue = {
    length: options.length,
    signatures: byPlace([
      first,
      ...(options.signatures ?? []).filter((each) => each.at > 0),
    ]),
    tempi: byPlace(options.tempi ?? []),
  };
  let sections = sectionsOf(first, value.signatures);

  const nameIn = (among: readonly MeterSection[], beat: number) => {
    const { bar, beat: inBar, sixteenth } = placeAt(among, beat);
    return `${bar}.${inBar}.${sixteenth}`;
  };
  const parseIn = (
    among: readonly MeterSection[],
    position: unknown
  ): number | undefined => {
    if (typeof position === "number") {
      return Number.isFinite(position) && position >= 0 ? position : undefined;
    }
    if (typeof position !== "string") {
      return;
    }
    const parts = position.trim().split(".");
    if (parts.length > 3 || parts.some((part) => !DIGITS.test(part))) {
      return;
    }
    const [bar = 1, beat = 1, sixteenth = 1] = parts.map(Number);
    return quartersAt(among, { bar, beat, sixteenth });
  };
  const nameOf = (beat: number) => nameIn(sections, beat);
  /** The signature a beat is in. */
  const sectionAt = (beat: number) => {
    const { beatsPerBar, beatUnit } =
      sections.findLast((each) => each.at <= beat + SAME_PLACE) ?? first;
    return { at: 0, beatUnit, beatsPerBar };
  };
  const parse = (position: unknown) => parseIn(sections, position);
  /** The bars a signature moved from `moving` lands among: the meter without it. */
  const sectionsWithout = (moving?: number) =>
    moving === undefined
      ? sections
      : sectionsOf(
          first,
          value.signatures.filter(
            (each, index) =>
              index === 0 || Math.abs(each.at - moving) >= SAME_PLACE
          )
        );

  const emit = (previous: MeterValue, origin: ChangeOrigin, reason: string) => {
    const change = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
  };
  const replace = (next: MeterValue, origin: ChangeOrigin, reason: string) => {
    const previous = value;
    value = {
      length: next.length,
      signatures: byPlace(next.signatures),
      tempi: byPlace(next.tempi),
    };
    sections = sectionsOf(first, value.signatures);
    emit(previous, origin, reason);
  };

  type Placed = { at: number } | { error: string };
  const placeOf = (
    asked: unknown,
    kind: MeterKind,
    among: readonly MeterSection[] = sections,
    cut = false
  ): Placed => {
    const at = parseIn(among, asked);
    if (at === undefined) {
      return { error: `${POSITION_TAKES} ${JSON.stringify(asked)} is not.` };
    }
    if (at > value.length) {
      return {
        error: `A change goes from ${nameOf(0)} to ${nameOf(value.length)}, not ${nameOf(at)}.`,
      };
    }
    if (kind === "tempo" && at < SAME_PLACE) {
      return {
        error:
          "The tempo at 1.1.1 is the transport's own: set it there. A tempo change comes after the start.",
      };
    }
    const place = placeAt(among, at);
    if (
      kind === "signature" &&
      !cut &&
      (place.beat !== 1 || place.sixteenth !== 1)
    ) {
      return {
        error: `A signature changes on a bar line, such as "${place.bar + 1}.1.1". ${nameIn(among, at)} is inside bar ${place.bar}.`,
      };
    }
    return { at };
  };

  const signatureOf = (asked: unknown) => {
    const match = typeof asked === "string" ? SIGNATURE_TEXT.exec(asked) : null;
    const beatsPerBar = Number(match?.[1]);
    const beatUnit = Number(match?.[2]);
    return match &&
      beatsPerBar >= 1 &&
      beatsPerBar <= 99 &&
      BEAT_UNITS.includes(beatUnit)
      ? { beatUnit, beatsPerBar }
      : undefined;
  };
  const bpmOf = (asked: unknown) => {
    const bpm =
      typeof asked === "string" ? Number.parseFloat(asked) : Number(asked);
    return Number.isFinite(bpm) && bpm >= MIN_BPM && bpm <= MAX_BPM
      ? Math.round(bpm * 100) / 100
      : undefined;
  };
  const kindOf = (asked: unknown): MeterKind | undefined =>
    asked === "signature" || asked === "tempo" ? asked : undefined;
  const KIND_TAKES = 'A change is a "signature" or a "tempo".';

  const listOf = (kind: MeterKind) =>
    (kind === "signature" ? value.signatures : value.tempi) as readonly {
      at: number;
    }[];
  const at = (kind: MeterKind, place: number) =>
    listOf(kind).find((each) => Math.abs(each.at - place) < SAME_PLACE);
  const without = <T extends { at: number }>(
    list: readonly T[],
    place: number
  ) => list.filter((each) => Math.abs(each.at - place) >= SAME_PLACE);

  const signature: Meter["signature"] = (
    where,
    asked,
    origin = {},
    cut = false
  ) => {
    const held = signatureOf(asked);
    if (!held) {
      return {
        error: `A signature is beats over a note, such as "7/8": 1 to 99 beats of 1, 2, 4, 8 or 16. ${JSON.stringify(asked)} is not.`,
        ok: false,
      };
    }
    const place = placeOf(where, "signature", sections, cut);
    if ("error" in place) {
      return { error: place.error, ok: false };
    }
    const name = nameOf(place.at);
    const signatures =
      place.at < SAME_PLACE
        ? value.signatures.map((each, index) =>
            index === 0 ? { ...each, ...held } : each
          )
        : [...without(value.signatures, place.at), { at: place.at, ...held }];
    if (place.at < SAME_PLACE) {
      Object.assign(first, held);
    }
    replace({ ...value, signatures }, origin, "signature");
    return { ok: true, place: name, signature: named({ at: 0, ...held }) };
  };

  const tempo: Meter["tempo"] = (where, asked, origin = {}) => {
    const bpm = bpmOf(asked);
    if (bpm === undefined) {
      return {
        error: `A tempo is ${MIN_BPM} to ${MAX_BPM} quarter notes a minute. ${JSON.stringify(asked)} is not.`,
        ok: false,
      };
    }
    const place = placeOf(where, "tempo");
    if ("error" in place) {
      return { error: place.error, ok: false };
    }
    replace(
      {
        ...value,
        tempi: [
          ...without(value.tempi, place.at),
          {
            at: place.at,
            bpm,
            // A ramp set there stays.
            ...(value.tempi.find(
              (each) => Math.abs(each.at - place.at) < SAME_PLACE
            )?.ramp
              ? { ramp: true }
              : {}),
          },
        ],
      },
      origin,
      "tempo"
    );
    return { bpm, ok: true, place: nameOf(place.at) };
  };

  const ramp: Meter["ramp"] = (where, on, origin = {}) => {
    if (on !== undefined && typeof on !== "boolean") {
      return {
        error: `ramp takes true or false, or nothing to turn it the other way: ${JSON.stringify(on)} is not.`,
        ok: false,
      };
    }
    const asked = parse(where);
    const change =
      asked === undefined
        ? undefined
        : value.tempi.find((each) => Math.abs(each.at - asked) < SAME_PLACE);
    if (!change) {
      return {
        error: `No tempo changes at ${JSON.stringify(where)}: a ramp goes from a change to the next.`,
        ok: false,
      };
    }
    const next = on ?? !change.ramp;
    if (next !== (change.ramp === true)) {
      const { ramp: _, ...held } = change;
      replace(
        {
          ...value,
          tempi: value.tempi.map((each) =>
            each === change
              ? { ...held, ...(next ? { ramp: true } : {}) }
              : each
          ),
        },
        origin,
        "ramp"
      );
    }
    return { ok: true, place: nameOf(change.at), ramp: next };
  };

  const found = (
    kind: unknown,
    where: unknown
  ): { error: string } | { change: { at: number }; kind: MeterKind } => {
    const held = kindOf(kind);
    if (!held) {
      return { error: `${KIND_TAKES} ${JSON.stringify(kind)} is neither.` };
    }
    const place = parse(where);
    const change = place === undefined ? undefined : at(held, place);
    if (!change || (held === "signature" && change.at < SAME_PLACE)) {
      const there = listOf(held)
        .filter((each) => held === "tempo" || each.at > SAME_PLACE)
        .map((each) => nameOf(each.at));
      return {
        error:
          held === "signature" && change
            ? "The song's own signature stays: set another at 1.1.1."
            : `No ${held} change is at ${JSON.stringify(where)}. There are ${there.join(", ") || "none"}.`,
      };
    }
    return { change, kind: held };
  };

  const remove: Meter["remove"] = (kind, where, origin = {}) => {
    const held = found(kind, where);
    if ("error" in held) {
      return { error: held.error, ok: false };
    }
    const next =
      held.kind === "signature"
        ? { ...value, signatures: without(value.signatures, held.change.at) }
        : { ...value, tempi: without(value.tempi, held.change.at) };
    replace(next, origin, "remove");
    return { ok: true };
  };

  const move: Meter["move"] = (kind, from, to, origin = {}) => {
    const held = found(kind, from);
    if ("error" in held) {
      return { error: held.error, ok: false };
    }
    const place = placeOf(
      to,
      held.kind,
      held.kind === "signature" ? sectionsWithout(held.change.at) : sections
    );
    if ("error" in place) {
      return { error: place.error, ok: false };
    }
    if (Math.abs(place.at - held.change.at) < SAME_PLACE) {
      return { ok: true, place: nameOf(place.at) };
    }
    const moved = { ...held.change, at: place.at };
    const next =
      held.kind === "signature"
        ? {
            ...value,
            signatures: [
              ...without(without(value.signatures, held.change.at), place.at),
              moved as TimelineSignatureChange,
            ],
          }
        : {
            ...value,
            tempi: [
              ...without(without(value.tempi, held.change.at), place.at),
              moved as TimelineTempoChange,
            ],
          };
    replace(next, origin, "move");
    return { ok: true, place: nameOf(place.at) };
  };

  const set: Meter["set"] = (asked, origin = {}) => {
    const given = asked as Partial<MeterValue> | null;
    if (!(Array.isArray(given?.signatures) && Array.isArray(given?.tempi))) {
      return { error: "A meter is { signatures, tempi, length }.", ok: false };
    }
    const length = given.length ?? value.length;
    if (!(Number.isFinite(length) && length > 0)) {
      return {
        error: `A length is beats above 0. ${JSON.stringify(given.length)} is not.`,
        ok: false,
      };
    }
    const [own] = given.signatures;
    if (own) {
      Object.assign(first, {
        beatUnit: own.beatUnit,
        beatsPerBar: own.beatsPerBar,
      });
    }
    replace({ ...(given as MeterValue), length }, origin, "set");
    return { ok: true };
  };

  return {
    agent: {
      actions: ["signature", "tempo", "ramp", "move", "remove"],
      call: (action, args, origin) => {
        if (action === "signature") {
          // A third `true` cuts the bar it lands inside.
          return signature(args[0], args[1], origin, args[2] === true);
        }
        if (action === "tempo") {
          return tempo(args[0], args[1], origin);
        }
        if (action === "ramp") {
          return ramp(args[0], args[1], origin);
        }
        if (action === "move") {
          return move(args[0], args[1], args[2], origin);
        }
        return remove(args[0], args[1], origin);
      },
      component: "meter",
      read: () => ({
        signatures: value.signatures.map((each) => ({
          place: nameOf(each.at),
          signature: named(each),
        })),
        tempi: value.tempi.map((each) => ({
          bpm: each.bpm,
          place: nameOf(each.at),
          ...(each.ramp ? { ramp: true } : {}),
        })),
      }),
    },
    barLineFrom: (beat, direction, moving) => {
      const lines = barLines(sectionsWithout(moving), [0, value.length]).map(
        (each) => each.value
      );
      return direction > 0
        ? lines.find((each) => each > beat + SAME_PLACE)
        : lines.findLast((each) => each < beat - SAME_PLACE);
    },
    barLineNear: (beat, moving) => {
      const among = sectionsWithout(moving);
      const near = barLines(among, [
        Math.max(0, beat - (among.at(-1)?.bar ?? 4) * 2),
        beat + (among.at(-1)?.bar ?? 4) * 2,
      ]);
      return near.reduce(
        (best, each) =>
          Math.abs(each.value - beat) < Math.abs(best - beat)
            ? each.value
            : best,
        near[0]?.value ?? 0
      );
    },
    barLengthAt: (beat) => {
      const { beatsPerBar, beatUnit } = sectionAt(beat);
      return (beatsPerBar * 4) / beatUnit;
    },
    beatAtSeconds: (seconds, bpm) =>
      quartersAtSeconds(seconds, bpm, value.tempi),
    confirm: options.confirm,
    get: () => value,
    id: options.id ?? "meter",
    label: options.label ?? "Meter",
    length: () => value.length,
    move,
    nameOf,
    parse,
    ramp,
    remove,
    secondsAt: (beat, bpm) => secondsAt(beat, bpm, value.tempi),
    set,
    signature,
    signatureAt: (beat) => named(sectionAt(beat)),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    tempo,
    tempoAt: (beat, bpm) => tempoAt(beat, bpm, value.tempi),
  };
}

/**
 * Makes the arrangement last until `end` at least, as a recording that went
 * past its end asks: the meter's length to the bar line at or after it, in
 * the last signature's bars, one change. Nothing when it lasts that long.
 */
export function lengthenTo(
  meter: Pick<Meter, "barLengthAt" | "get" | "set">,
  end: number,
  origin: ChangeOrigin = {}
) {
  const value = meter.get();
  if (end <= value.length + 1e-9) {
    return;
  }
  const from = value.signatures.at(-1)?.at ?? 0;
  const bar = meter.barLengthAt(from);
  meter.set(
    {
      ...value,
      length: from + Math.ceil((end - from - 1e-9) / bar) * bar,
    },
    origin
  );
}

/**
 * The metronome's beats from the start to `beats` (in quarter notes), through
 * each signature as `sections` count them: an eighth a beat in 6/8, a part of
 * one between two. Where its needle stands, as `clicksInRun` clicks. Pure.
 */
export function clicksBefore(
  sections: readonly MeterSection[],
  beats: number
): number {
  let count = 0;
  for (const [index, section] of sections.entries()) {
    const next = sections[index + 1]?.at ?? Number.POSITIVE_INFINITY;
    if (beats < next) {
      return count + (beats - section.at) / section.beat;
    }
    count += (next - section.at) / section.beat;
  }
  return count;
}
