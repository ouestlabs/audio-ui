import type { Transport } from "../transport";
import type { LiveNotes, NoteEvent, NoteStream } from ".";
import { LEAST, placeOf } from "./passes";

/** How often, in milliseconds, a recording of notes looks where the transport is: for a turn of the loop or the punch out with no note played. */
const NOTES_TICK = 20;

/** A note played into a pass, in beats from the start of the arrangement. */
export interface PlayedNote {
  end: number;
  pitch: number;
  start: number;
  velocity: number;
}

/** A pass of notes, closed: where it starts and ends, and the notes played in it. */
export interface NotePass {
  at: number;
  end: number;
  notes: readonly PlayedNote[];
}

/** The notes being taken in passes as the transport plays: what `createNotePasses` returns. */
export interface NotePasses {
  /** Looks where the transport is: a turn of the loop closes the pass, the end of a pass that does not loop ends the take. */
  advance: () => void;
  /** Ends the take where the transport is, or where it stopped: the keys held end there, the pass so far closed, the input let go of. Nothing is taken after. */
  finish: () => void;
  /** Follows a change of the transport, as it is told of it: `sought` when it was moved, else its loop, its punch or its tempo. */
  follow: (sought: boolean) => void;
  /** The notes of the pass as a view draws them, from its start, one held lasting until now: `null` while no note is taken. */
  live: () => Omit<LiveNotes, "tracks"> | null;
  /** Whether notes are taken: not before the punch in, nor once the take is over. */
  open: () => boolean;
}

/**
 * The notes `stream` gives, taken in passes as the transport plays, by its
 * clock: from `from`, where a recording was asked, or the punch in, to the
 * loop's end when it loops or punches out there, else on and on (`placeOf`).
 * A turn of the loop is the transport going back, or a turn more than it had
 * made even where nothing looked while it went round (a hidden tab holds the
 * timers back). It closes the pass, as moving the transport does, where the
 * transport had come: a key held is split there, and goes on in the next
 * pass. `closed` hears each pass that holds a note, `turned` that another
 * follows it, and `ended` the end of a pass that does not loop: the take is
 * over. `changed` hears that a note came, or time went by. With `hits`, each
 * press is taken alone, as a drum's hit: a note where it was struck, as long
 * as nothing, its let go not waited for. No framework, no DOM.
 */
export function createNotePasses(
  transport: Pick<
    Transport,
    "beat" | "playedFrom" | "playedTo" | "state" | "turns"
  >,
  stream: NoteStream,
  { from, hits }: { from: number; hits?: boolean },
  on: {
    changed: () => void;
    closed: (pass: NotePass) => void;
    ended: () => void;
    turned?: () => void;
  }
): NotePasses {
  let place = placeOf(from, transport.state());
  /** On its way to the punch in, taking the notes, or over. */
  let phase: "over" | "taking" | "waiting" =
    place.until === from ? "taking" : "waiting";
  /** The notes of the pass let go. */
  let done: PlayedNote[] = [];
  /** The keys held, by pitch: where each was pressed and how hard. */
  const held = new Map<number, { start: number; velocity: number }>();
  /** Where the transport was last seen: a turn of the loop is it going back. */
  let last = from;
  /** The turns of the loop the transport had made when last seen: one more is a turn, even where it is past where it was. */
  let turns = transport.turns();

  /** Closes the pass at `until`, the keys held ending there: they go on from `next` when another pass takes them. */
  const close = (until: number, next?: number) => {
    const notes = [
      ...done,
      ...[...held].map(([pitch, note]) => ({ end: until, pitch, ...note })),
    ].filter((note) => hits || note.end - note.start >= LEAST);
    if (notes.length > 0) {
      on.closed({ at: place.at, end: until, notes });
    }
    done = [];
    if (next === undefined) {
      held.clear();
      return;
    }
    for (const note of held.values()) {
      note.start = next;
    }
  };

  const over = () => {
    phase = "over";
    clearInterval(ticker);
    stream.stop();
  };

  /** Follows the transport to `now`. */
  const come = (now: number) => {
    // Its turns counted, for when nothing looked while the loop went round.
    const count = transport.turns();
    const turned = count > turns || now < last - LEAST;
    last = now;
    turns = count;
    if (phase === "waiting") {
      // Up to the punch in, or round the loop to it.
      if (place.until === place.at ? now >= place.at : turned) {
        phase = "taking";
      }
    } else if (phase === "taking" && place.turnsTo === undefined) {
      if (now >= place.end) {
        close(place.end);
        over();
        on.ended();
      }
    } else if (phase === "taking" && turned) {
      close(place.end, place.turnsTo);
      place = { ...place, at: place.turnsTo as number };
      on.turned?.();
    }
  };
  const advance = () => come(transport.beat());

  const hear = (event: NoteEvent) => {
    advance();
    if (phase !== "taking") {
      return;
    }
    const now = Math.max(last, place.at);
    const note = held.get(event.pitch);
    if (event.on && hits) {
      // A hit, where it was struck: its let go says nothing.
      const { pitch, velocity } = event;
      done.push({ end: now, pitch, start: now, velocity });
    } else if (event.on && !note) {
      held.set(event.pitch, { start: now, velocity: event.velocity });
    } else if (!event.on && note) {
      held.delete(event.pitch);
      done.push({
        end: Math.min(last, place.end),
        pitch: event.pitch,
        ...note,
      });
    }
    on.changed();
  };

  const ticker = setInterval(() => {
    advance();
    if (phase !== "over") {
      on.changed();
    }
  }, NOTES_TICK);
  stream.listen(hear);

  return {
    advance,
    finish: () => {
      const now = transport.state().playing
        ? transport.beat()
        : transport.playedTo();
      if (phase === "taking" && place.turnsTo !== undefined) {
        // A turn of the loop since it was last seen.
        come(now);
      }
      if (phase === "taking") {
        close(Math.min(Math.max(now, place.at), place.end));
      }
      if (phase !== "over") {
        over();
      }
    },
    follow: (sought) => {
      // What it played before the change, by the loop as it was.
      come(sought ? transport.playedTo() : transport.beat());
      if (phase === "over") {
        return;
      }
      const now = sought ? transport.playedFrom() : transport.beat();
      const next = placeOf(now, transport.state());
      if (phase === "taking" && !sought) {
        place = { ...next, at: place.at };
      } else {
        const taking = next.until === now;
        if (phase === "taking") {
          close(last, taking ? now : undefined);
          on.turned?.();
        }
        place = next;
        phase = taking ? "taking" : "waiting";
      }
      last = now;
      turns = transport.turns();
    },
    live: () => {
      if (phase !== "taking") {
        return null;
      }
      const { at, end } = place;
      const now = transport.beat();
      return {
        at,
        length: Math.max(0, Math.min(now, end) - at),
        notes: [
          ...done.map((note) => ({
            at: note.start - at,
            length: note.end - note.start,
            pitch: note.pitch,
            velocity: note.velocity,
          })),
          ...[...held].map(([pitch, note]) => ({
            at: note.start - at,
            length: Math.max(0, now - note.start),
            pitch,
            velocity: note.velocity,
          })),
        ],
      };
    },
    open: () => phase === "taking",
  };
}
