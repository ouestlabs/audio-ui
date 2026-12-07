import type { LiveNotes, NoteEvent } from "@/models/recording";
import type { Transport } from "@/models/transport";

/** A pass shorter than this, in beats, is no take, and a note shorter is no note. */
export const LEAST = 1e-3;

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
  /** Follows the transport to `now`: a turn of the loop closes the pass, the end of a pass that does not loop ends the take. */
  advance: (now: number) => void;
  /** Ends the take where the transport is: the keys held end there, the pass so far closed. Nothing is taken after. */
  finish: () => void;
  /** Takes a key pressed or let go where the transport is, `now`; says whether notes are taken: not before the punch in, nor once it is over. */
  hear: (event: NoteEvent, now: number) => boolean;
  /** The notes of the pass as a view draws them, from its start, one held lasting until `now`: `null` while no note is taken. */
  live: (now: number) => Omit<LiveNotes, "tracks"> | null;
  /** Whether notes are taken: not before the punch in. */
  open: () => boolean;
}

/**
 * The notes played from `from`, where a recording was asked, taken in passes
 * as the transport plays, by its clock: from `at`, the position or the punch
 * in (from the loop's next turn when that came before `from`), to `end`, the
 * loop's end when it loops or punches out there, else on and on. A turn of
 * the loop is the transport going back, or a turn more than it had made even
 * where nothing looked while it went round (a hidden tab holds the timers
 * back): it closes the pass, a key held across it split there. `closed`
 * hears each pass that holds a note, `turned` each turn once its pass closed,
 * with the next pass's span, and `ended` the end of a pass that does not
 * loop: the take is over, to `finish`. With `hits`, each press is taken
 * alone, as a drum's hit: a note where it was struck, as long as nothing, its
 * let go not waited for. No framework, no DOM.
 */
export function createNotePasses(
  transport: Pick<Transport, "beat" | "state" | "turns">,
  place: {
    at: number;
    end: number;
    from: number;
    hits?: boolean;
    loops: boolean;
  },
  on: {
    closed: (pass: NotePass) => void;
    ended: () => void;
    turned?: (next: { at: number; end: number }) => void;
  }
): NotePasses {
  const { end, from, loops } = place;
  /** Where the pass starts, in beats. */
  let { at } = place;
  /** The notes of the pass let go. */
  let done: PlayedNote[] = [];
  /** The keys held, by pitch: where each was pressed and how hard. */
  const held = new Map<number, { start: number; velocity: number }>();
  /** Where the transport was last seen: a turn of the loop is it going back. */
  let last = from;
  /** The turns of the loop the transport had made when last seen: one more is a turn, even where it is past where it was. */
  let turns = transport.turns();
  /** Whether notes are taken: not before the punch in. */
  let open = at === from;
  /** Punched in after the loop's start: the notes are taken from its next turn. */
  const waitTurn = at < from;
  let over = false;

  /** Closes the pass at `until`: the keys held end there, and go on from the loop's start when it turns. */
  const close = (until: number, turning: boolean) => {
    const notes = [
      ...done,
      ...[...held].map(([pitch, note]) => ({ end: until, pitch, ...note })),
    ].filter((note) => place.hits || note.end - note.start >= LEAST);
    if (notes.length > 0) {
      on.closed({ at, end: until, notes });
    }
    done = [];
    if (turning) {
      const {
        loop: { start },
      } = transport.state();
      at = start;
      for (const note of held.values()) {
        note.start = start;
      }
    } else {
      held.clear();
    }
  };

  const advance = (now: number) => {
    if (over) {
      return;
    }
    // Its turns counted, for when nothing looked while the loop went round.
    const count = transport.turns();
    const turned = count > turns || now < last - LEAST;
    last = now;
    turns = count;
    if (!open) {
      open = waitTurn ? turned : now >= at;
      return;
    }
    if (loops && turned) {
      close(end, true);
      on.turned?.({ at, end });
    } else if (!loops && now >= end) {
      on.ended();
    }
  };

  return {
    advance,
    finish: () => {
      if (over) {
        return;
      }
      if (loops) {
        advance(transport.beat());
      }
      const now = Math.min(Math.max(transport.beat(), at), end);
      close(open ? now : at, false);
      over = true;
    },
    hear: (event, now) => {
      advance(now);
      if (over || !open) {
        return false;
      }
      if (place.hits) {
        // A hit, where it was struck: its let go says nothing.
        if (event.on) {
          const start = Math.max(now, at);
          done.push({
            end: start,
            pitch: event.pitch,
            start,
            velocity: event.velocity,
          });
        }
      } else if (event.on) {
        if (!held.has(event.pitch)) {
          held.set(event.pitch, {
            start: Math.max(now, at),
            velocity: event.velocity,
          });
        }
      } else {
        const note = held.get(event.pitch);
        if (note) {
          held.delete(event.pitch);
          done.push({
            end: Math.min(now, end),
            pitch: event.pitch,
            ...note,
          });
        }
      }
      return true;
    },
    live: (now) =>
      open && !over
        ? {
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
          }
        : null,
    open: () => open,
  };
}
