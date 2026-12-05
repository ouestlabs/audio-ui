import type {
  TimelineSignatureChange,
  TimelineTempoChange,
} from "@/components/audio-ui/timeline/core/meter";
import type { AgentFace, ModelChange, Source } from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";
import type { Item, Wanted } from "@/models/sequence";
import { noteValueOf } from "@/models/time";

/** What was copied: clips, or a stretch of time with what it holds, each from its start. */
export interface Copied {
  /** The clips, or their pieces, each from the copy's start, on its own track. */
  clips: readonly Item[];
  /** How long it is, in beats. */
  length: number;
  /** The markers in it, from its start: a copy of time has them. */
  markers: readonly { at: number; name: string }[];
  /** The automation's points in it, from its start, each on its lane, with the line's values at its edges: a copy of time has them. */
  points?: readonly Wanted[];
  /** The signatures in it, from its start, the one it began in first: a copy of time has them. */
  signatures: readonly TimelineSignatureChange[];
  /** The tempi in it, from its start, the one it began at first: a copy of time has them. */
  tempi: readonly TimelineTempoChange[];
  /** Whether it is a stretch of time, through every track, or clips. */
  time: boolean;
  /** The tracks it was copied from, in their order. */
  tracks: readonly string[];
}

/**
 * The track each of a copy's tracks lands on, among `lanes`: a copy through
 * every track lands on its own tracks, any other with its first on `first`,
 * the others below it as they were, and on its own when `first` is none of
 * `lanes`. A track past the last is none.
 */
export function tracksFor(
  copied: Pick<Copied, "tracks">,
  lanes: readonly string[],
  first: string | undefined
): (track: string) => string | undefined {
  if (lanes.every((lane) => copied.tracks.includes(lane))) {
    return (track) => (lanes.includes(track) ? track : undefined);
  }
  const at = lanes.indexOf(first ?? "");
  const shift = at < 0 ? 0 : at - lanes.indexOf(copied.tracks[0] ?? "");
  return (track) => {
    const index = lanes.indexOf(track);
    return index < 0 ? undefined : lanes[index + shift];
  };
}

/**
 * One copy of several, each from where it was: the later ones moved by their
 * distance from the first, as a command over several stretches selected
 * copies them, the stretch between them empty.
 */
export function joinCopies(
  copies: readonly { at: number; copied: Copied }[]
): Copied | null {
  const sorted = copies.toSorted((a, b) => a.at - b.at);
  const [first] = sorted;
  const last = sorted.at(-1);
  if (!(first && last)) {
    return null;
  }
  const moved = <T extends { at: number }>(
    pick: (copied: Copied) => readonly T[] | undefined
  ) =>
    sorted.flatMap(({ at, copied }) =>
      (pick(copied) ?? []).map((each) => ({
        ...each,
        at: each.at + at - first.at,
      }))
    );
  const points = sorted.some(({ copied }) => copied.points)
    ? sorted.flatMap(({ at, copied }) =>
        (copied.points ?? []).map((each) => ({
          ...each,
          start: (each.start ?? 0) + at - first.at,
        }))
      )
    : undefined;
  return {
    clips: sorted.flatMap(({ at, copied }) =>
      copied.clips.map((each) => ({
        ...each,
        start: each.start + at - first.at,
      }))
    ),
    length: last.at - first.at + last.copied.length,
    markers: moved((copied) => copied.markers),
    ...(points ? { points } : {}),
    signatures: moved((copied) => copied.signatures),
    tempi: moved((copied) => copied.tempi),
    time: sorted.every(({ copied }) => copied.time),
    tracks: [...new Set(sorted.flatMap(({ copied }) => copied.tracks))],
  };
}

/** A command over several stretches, while it runs: what it copied, each where it was, where the stretch it runs on starts, and who copied. */
interface Gathering {
  at: () => number;
  copies: { at: number; copied: Copied }[];
  origin: ChangeOrigin;
}

export interface Clipboard {
  readonly agent: AgentFace;
  /** Runs a command over several stretches: what it copies in each, held as one copy, each where it was (`startOf` when it copies it). */
  gather: <T>(run: () => T, startOf: () => number) => T;
  get: () => Copied | null;
  readonly id: string;
  readonly label: string;
  /** Holds a copy in place of the one before. */
  put: (copied: Copied, origin?: ChangeOrigin) => void;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
}

/**
 * What was copied in an arrangement, with no framework and no DOM: clips, or
 * a stretch of time with its clips, markers and meter changes. One clipboard
 * for the clips' copy and the time commands, which an agent reads. Not part
 * of the arrangement: no undo takes it back.
 */
export function createClipboard(options: {
  id?: string;
  label?: string;
  /** A track's name, from its id. */
  trackName: (track: string) => string;
}): Clipboard {
  const listeners = new Set<(change: ModelChange) => void>();
  let copied: Copied | null = null;
  let gathering: Gathering | undefined;

  const hold = (next: Copied, origin: ChangeOrigin) => {
    const previous = copied;
    copied = next;
    const change = {
      previous,
      reason: origin.reason ?? "copy",
      source: origin.source ?? ("programmatic" as Source),
      value: next,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
    }
  };

  const describe = (held: Copied) => ({
    clips: held.clips.length,
    // In quarter notes, as every length of the arrangement is.
    length: noteValueOf(held.length, { beatsPerBar: 4, beatUnit: 4 }),
    ...(held.markers.length > 0
      ? { markers: held.markers.map((each) => each.name) }
      : {}),
    ...(held.points?.length ? { points: held.points.length } : {}),
    time: held.time,
    tracks: held.tracks.map(options.trackName),
  });

  return {
    agent: {
      actions: [],
      call: () => ({ error: "The clipboard is a reading.", ok: false }),
      component: "clipboard",
      read: () => ({ copied: copied ? describe(copied) : null }),
    },
    gather: (run, startOf) => {
      if (gathering) {
        return run();
      }
      const going: Gathering = {
        at: startOf,
        copies: [],
        origin: {},
      };
      gathering = going;
      try {
        return run();
      } finally {
        gathering = undefined;
        const joined = joinCopies(going.copies);
        if (joined) {
          hold(joined, going.origin);
        }
      }
    },
    get: () => copied,
    id: options.id ?? "clipboard",
    label: options.label ?? "Clipboard",
    put: (next, origin = {}) => {
      if (gathering) {
        gathering.copies.push({ at: gathering.at(), copied: next });
        gathering.origin = origin;
        return;
      }
      hold(next, origin);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
