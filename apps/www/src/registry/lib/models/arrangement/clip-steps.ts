import { DRUM_RACK_DEVICE, type RackChain } from "../chain/rack";
import type { ClipView } from "../clip-view";
import type { Meter } from "../meter";
import type { ModelCallResult } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { Selected, Selection } from "../selection";
import type { Item, Sequence } from "../sequence";
import {
  type MidiSource,
  PATTERN_STEP,
  playsNotes,
  type Sources,
  sourceIdOf,
  sourcePlaceIn,
} from "../sources";
import type { Track, Tracks } from "../tracks";
import { type Transport, watchPosition } from "../transport";

/** A sequencer track's channels: the pads of the drum rack at the head of its devices, in their order, and that rack's id. */
export interface TrackPads {
  pads: readonly (RackChain & { pad: NonNullable<RackChain["pad"]> })[];
  rack: string;
}

/** The pads of a track's drum rack, the rows of its patterns; none when it holds no drum rack. */
export function trackPadsOf(
  track: Pick<Track, "devices"> | undefined
): TrackPads | undefined {
  const device = track?.devices?.find(
    (each) => each.device === DRUM_RACK_DEVICE && each.rack
  );
  if (!device?.rack) {
    return;
  }
  return {
    pads: device.rack.chains.filter(
      (chain): chain is TrackPads["pads"][number] => chain.pad !== undefined
    ),
    rack: device.id,
  };
}

/** The patterns of a track: the ones its clips play, once each, in the order the clips first play them, then the ones made for it that no clip plays now, by name. */
export function trackPatternsOf(
  track: string,
  clips: readonly Item[],
  tracks: Pick<Tracks, "laneOf">,
  sources: Pick<Sources, "get" | "source">
): MidiSource[] {
  const played = new Set(
    clips
      .filter((clip) => tracks.laneOf(clip.lane)?.track.id === track)
      .toSorted((a, b) => a.start - b.start)
      .flatMap((clip) => sourceIdOf(clip) ?? [])
  );
  const made = sources
    .get()
    .filter(
      (each): each is MidiSource =>
        each.kind === "midi" &&
        !played.has(each.id) &&
        each.id.startsWith(`${track}-pattern-`)
    )
    .toSorted((a, b) =>
      (a.name ?? a.id).localeCompare(b.name ?? b.id, undefined, {
        numeric: true,
      })
    );
  return [
    ...[...played].flatMap((id) => {
      const found = sources.source(id);
      return found?.kind === "midi" ? [found] : [];
    }),
    ...made,
  ];
}

/** The step of its pattern the clip shown is at, as a step grid marks it: -1 while the transport stops or plays outside the clip. */
export function clipStepOf(
  clipView: Pick<ClipView, "shown">,
  transport: Transport,
  sources: Pick<Sources, "loopOf">
) {
  return {
    getSnapshot: () => {
      const clip = clipView.shown();
      const beat = transport.beat();
      if (
        !(clip && transport.state().playing) ||
        beat < clip.start ||
        beat >= clip.start + clip.length
      ) {
        return -1;
      }
      return (
        sourcePlaceIn(clip, beat - clip.start, sources.loopOf(clip)) /
        PATTERN_STEP
      );
    },
    subscribe: (listener: () => void) =>
      watchPosition(transport, () => listener()),
  };
}

/** The first "Pattern n" no pattern is named, and an id no source has. */
function freePattern(
  track: string,
  sources: Pick<Sources, "get" | "source">
): { id: string; name: string } {
  const names = new Set(sources.get().map((each) => each.name));
  let count = 1;
  while (
    names.has(`Pattern ${count}`) ||
    sources.source(`${track}-pattern-${count}`)
  ) {
    count += 1;
  }
  return { id: `${track}-pattern-${count}`, name: `Pattern ${count}` };
}

/**
 * Gives a clip a new pattern of its own, empty and `steps` long, named
 * "Pattern n": the source added and the clip playing it, one step when
 * `batch` makes them one.
 */
export function newPatternFor(
  clip: Item,
  track: string,
  steps: number,
  models: {
    batch: <T>(run: () => T) => T;
    sequence: Pick<Sequence, "edit">;
    sources: Pick<Sources, "add" | "get" | "source">;
  },
  origin: ChangeOrigin
): ModelCallResult & { source?: string } {
  const { batch, sequence, sources } = models;
  const { id, name } = freePattern(track, sources);
  return batch(() => {
    const added = sources.add(
      { id, kind: "midi", length: steps * PATTERN_STEP, name, notes: [] },
      origin
    );
    if (!added.ok) {
      return added;
    }
    const done = sequence.edit(
      [{ fields: { source: id }, id: clip.id, type: "set" }],
      origin
    );
    return done.ok ? { ok: true, source: id } : done;
  });
}

/** How long a new pattern lasts at most, in beats: a bar of sixteen steps. */
const PATTERN_BEATS = 4;

/**
 * A clip of notes of its own, empty, over the time selected on each track of
 * notes it runs through: on a sequencer track a new pattern, "Pattern n", a
 * bar long or as long as the stretch when it is shorter, looped across it.
 * One step when `batch` makes it one; refused with no stretch selected on a
 * track of notes.
 */
export function insertNoteClips(
  models: {
    batch: <T>(run: () => T) => T;
    selection: { get: () => Pick<Selected, "range" | "tracks"> };
    sources: Pick<Sources, "get" | "insert" | "source">;
    tracks: Pick<Tracks, "kindOf">;
  },
  origin: ChangeOrigin
): ModelCallResult & { clips?: string[] } {
  const { batch, selection, sources, tracks } = models;
  const { range, tracks: lanes } = selection.get();
  const notes = lanes.filter((lane) => playsNotes(tracks.kindOf(lane)));
  if (!range || notes.length === 0) {
    return {
      error: "Select a stretch of time on a track of notes first.",
      ok: false,
    };
  }
  const [from, to] = range;
  return batch(() => {
    const clips: string[] = [];
    for (const lane of notes) {
      const made =
        tracks.kindOf(lane) === "sequencer"
          ? {
              ...freePattern(lane, sources),
              length: Math.min(PATTERN_BEATS, to - from),
            }
          : {};
      const done = sources.insert(lane, from, to, made, origin);
      if (!done.ok) {
        return done;
      }
      if (done.clip) {
        clips.push(done.clip);
      }
    }
    return { clips, ok: true };
  });
}

/**
 * A clip of notes of its own, empty, over the bar a place is in, on a track of
 * notes: a new pattern on a sequencer track. Next to another clip it takes the
 * room there is, so it covers none. One step when `batch` makes it one, and
 * the clip is selected; refused on another kind of track, and on a clip.
 */
export function insertNoteClipAt(
  models: Omit<Parameters<typeof insertNoteClips>[0], "selection"> & {
    meter: Pick<Meter, "barLineFrom" | "length">;
    selection: Pick<Selection, "selectClips">;
    sequence: Pick<Sequence, "get">;
  },
  { at, track }: { at: number; track: string },
  origin: ChangeOrigin
): ReturnType<typeof insertNoteClips> {
  const { meter, selection, sequence } = models;
  let to = meter.barLineFrom(at, 1) ?? meter.length();
  let from = meter.barLineFrom(to, -1) ?? 0;
  for (const { lane, length, start } of sequence.get()) {
    if (lane !== track) {
      continue;
    }
    if (start > at) {
      to = Math.min(to, start);
    } else {
      from = Math.max(from, start + length);
    }
  }
  if (from > at || to <= from) {
    return { error: "A clip is there already.", ok: false };
  }
  const done = insertNoteClips(
    {
      ...models,
      selection: { get: () => ({ range: [from, to], tracks: [track] }) },
    },
    origin
  );
  if (done.ok && done.clips) {
    selection.selectClips(done.clips, origin);
  }
  return done;
}

/** The lowest note from 36 up that no pad of `pads` answers: where a new channel goes. */
export function freePadNote(pads: TrackPads["pads"]) {
  const taken = new Set(pads.map((each) => each.pad.note));
  let note = 36;
  while (taken.has(note) && note < 127) {
    note += 1;
  }
  return note;
}
