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

export interface Clipboard {
  readonly agent: AgentFace;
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
    get: () => copied,
    id: options.id ?? "clipboard",
    label: options.label ?? "Clipboard",
    put: (next, origin = {}) => {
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
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
