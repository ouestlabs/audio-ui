import type { Item } from "@/models/sequence";

/** A stretch of a source a clip plays: from `at` in the clip for `length` beats, its source from `offset`, backwards when `reversed`. */
export interface Played {
  at: number;
  length: number;
  offset: number;
  reversed: boolean;
  /** The source's id: the clip's `source`, else its name. */
  source: string | undefined;
}

/** What a clip names as its source: its `source`, else its name. */
export const sourceIdOf = (clip: Pick<Item, "name" | "source">) =>
  clip.source ?? clip.name;

/** The part of `played` from `from` to `to` of what holds it, from `from`. */
function cut(played: Played, from: number, to: number): Played | undefined {
  const start = Math.max(from, played.at);
  const stop = Math.min(to, played.at + played.length);
  if (stop - start <= 1e-9) {
    return;
  }
  return {
    at: start - from,
    length: stop - start,
    // Backwards, the end of a stretch plays the start of its source.
    offset:
      played.offset +
      (played.reversed ? played.at + played.length - stop : start - played.at),
    reversed: played.reversed,
    source: played.source,
  };
}

/** Shorter than this, a stretch is none, in beats. */
const NONE = 1e-9;

/** A loop's own stretch, or none when it is switched off or has no length. */
const loopIn = (loop: readonly [number, number] | null | undefined) =>
  loop && loop[1] - loop[0] > NONE ? loop : undefined;

/**
 * What plays in the time of what a clip plays when it loops: up to the loop's
 * end as it is, then the loop again and again, from the turn before `from`
 * to `until`.
 */
function turnsOf(
  inside: readonly Played[],
  [start, end]: readonly [number, number],
  from: number,
  until: number
): Played[] {
  const length = end - start;
  const once = inside.flatMap((each) => cut(each, start, end) ?? []);
  const turns = inside.flatMap((each) => cut(each, 0, end) ?? []);
  const first = end + Math.max(0, Math.floor((from - end) / length)) * length;
  for (let at = first; at < until - NONE; at += length) {
    turns.push(...once.map((each) => ({ ...each, at: at + each.at })));
  }
  return turns;
}

/**
 * What a clip plays, in its own time from 0 to its length: a stretch of its
 * source, or, joined, the stretches of its parts, each cut where the clip's
 * `offset` and `length` leave it. Looped (`loop`, its own unless another is
 * given), what comes after the loop's end is the loop over and over, the
 * `offset` counting through the turns. The whole is turned around when it is
 * reversed. Pure.
 */
export function playedIn(
  clip: Pick<
    Item,
    "length" | "loop" | "name" | "offset" | "parts" | "reversed" | "source"
  >,
  loop: readonly [number, number] | null | undefined = clip.loop
): Played[] {
  // What it plays before its own window: the source from its start, or its parts where each is.
  const inside: Played[] = clip.parts
    ? clip.parts.flatMap((part) =>
        playedIn(part).map((each) => ({ ...each, at: each.at + part.start }))
      )
    : [
        {
          at: 0,
          length: Number.POSITIVE_INFINITY,
          offset: 0,
          reversed: false,
          source: sourceIdOf(clip),
        },
      ];
  const from = clip.offset ?? 0;
  const looping = loopIn(loop);
  const played = looping
    ? turnsOf(inside, looping, from, from + clip.length)
    : inside;
  const shown = played.flatMap(
    (each) => cut(each, from, from + clip.length) ?? []
  );
  if (!clip.reversed) {
    return shown;
  }
  return shown
    .map((each) => ({
      ...each,
      at: clip.length - each.at - each.length,
      reversed: !each.reversed,
    }))
    .toSorted((a, b) => a.at - b.at);
}

/**
 * Where in its source a clip plays `into` beats into it, held to what it
 * plays: looped, past the loop's end, in the loop again; reversed, from the
 * end of its stretch. What a playhead over the source shows. Pure.
 */
export function sourcePlaceIn(
  clip: Pick<
    Item,
    "length" | "loop" | "name" | "offset" | "parts" | "reversed" | "source"
  >,
  into: number,
  loop: readonly [number, number] | null | undefined = clip.loop
): number {
  const at = Math.min(Math.max(into, 0), clip.length);
  const played = playedIn(clip, loop);
  const stretch =
    played.find((each) => at < each.at + each.length) ?? played.at(-1);
  if (!stretch) {
    return (clip.offset ?? 0) + at;
  }
  const inside = Math.min(Math.max(at - stretch.at, 0), stretch.length);
  return stretch.reversed
    ? stretch.offset + stretch.length - inside
    : stretch.offset + inside;
}

/** Where in a clip, in its own time, each turn of its loop begins again: none when it does not loop. Pure. */
export function loopTurns(
  clip: Pick<Item, "length" | "offset" | "reversed">,
  loop: readonly [number, number] | null | undefined
): number[] {
  const looping = loopIn(loop);
  if (!looping) {
    return [];
  }
  const [, end] = looping;
  const length = looping[1] - looping[0];
  const from = clip.offset ?? 0;
  const turns: number[] = [];
  const first = end + Math.max(0, Math.ceil((from - end) / length)) * length;
  for (let at = first; at < from + clip.length - NONE; at += length) {
    if (at > from + NONE) {
      turns.push(at - from);
    }
  }
  return clip.reversed
    ? turns.map((at) => clip.length - at).toReversed()
    : turns;
}

/** A note as a clip shows it: where in the clip, how long, its pitch and how hard. */
export interface NoteShown {
  at: number;
  /** How likely it plays each time it comes round, when not always. */
  chance?: number;
  /** How far its velocity may stray each time it plays, when it does. */
  deviation?: number;
  length: number;
  /** Deactivated: drawn, and not played. */
  muted?: boolean;
  pitch: number;
  velocity: number;
}

/**
 * The notes of a MIDI source a stretch plays, in the clip's time: a note
 * begun before the stretch is not played, one past its end is cut there;
 * backwards, each ends where it began. Pure.
 */
export function notesIn(notes: readonly Item[], played: Played): NoteShown[] {
  const end = played.offset + played.length;
  return notes.flatMap((note) => {
    const pitch = Number(note.lane);
    const velocity = note.velocity ?? 1;
    // What a note holds besides, said only when it is not as a note is unsaid.
    const held = {
      ...(note.chance === undefined ? {} : { chance: note.chance }),
      ...(note.deviation === undefined ? {} : { deviation: note.deviation }),
      ...(note.muted ? { muted: true } : {}),
    };
    if (played.reversed) {
      const from = Math.max(note.start, played.offset);
      const to = Math.min(note.start + note.length, end);
      return to - from > 1e-9
        ? [
            {
              at: played.at + end - to,
              length: to - from,
              pitch,
              velocity,
              ...held,
            },
          ]
        : [];
    }
    if (note.start < played.offset - 1e-9 || note.start >= end - 1e-9) {
      return [];
    }
    return [
      {
        at: played.at + note.start - played.offset,
        length: Math.min(note.length, end - note.start),
        pitch,
        velocity,
        ...held,
      },
    ];
  });
}
