import type { WarpMode } from "@/lib/engine/playback";
import { DEFAULT_TEMPO } from "@/lib/engine/time";
import { type Clipboard, tracksFor } from "../clipboard";
import type { AgentFace, ModelCallResult, ModelChange, Source } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { Selection } from "../selection";
import {
  CLIP_COLORS,
  type ClipColor,
  type Edit,
  type Item,
  type OwnColor,
  pieceOf,
  type Sequence,
  wearable,
} from "../sequence";
import { beatsLong, LENGTH_TAKES, type Places, POSITION_TAKES } from "../time";
import { faded, unfaded } from "./fades";

/** What was asked of which clips: what an engine or a log hears. */
/** How a clip of sound may play at another tempo than its recording's. */
export const WARP_MODES = ["repitch", "beats", "tones"] as const;

/** How far a clip may be transposed, in semitones. */
export const TRANSPOSE_RANGE = [-48, 48] as const;

/** The fade a clip of sound gets at an edge laid down or cut, in seconds (CLP-006). */
export const EDGE_FADE = 0.004;

/** A clip of sound laid down: each edge with no fade of its own gets the one `fade` gives at its place, in beats, no longer than half the clip (CLP-006). */
export const withEdgeFades = <
  T extends Pick<Item, "fadeIn" | "fadeOut" | "length" | "start">,
>(
  clip: T,
  fade: (at: number) => number
): T => ({
  ...clip,
  fadeIn: clip.fadeIn ?? Math.min(fade(clip.start), clip.length / 2),
  fadeOut:
    clip.fadeOut ?? Math.min(fade(clip.start + clip.length), clip.length / 2),
});

/** The gain a clip may have of its own, in dB. */
export const GAIN_RANGE = [-70, 24] as const;

export interface ClipEdit {
  /** The clips it was asked of, by id, as they were. */
  clips: readonly string[];
  source: Source;
  type:
    | "activate"
    | "color"
    | "consolidate"
    | "cut"
    | "deactivate"
    | "duplicate"
    | "fade"
    | "gain"
    | "loop"
    | "paste"
    | "remove"
    | "rename"
    | "reverse"
    | "split"
    | "swing"
    | "transpose"
    | "unfade"
    | "unloop"
    | "warp";
}

/** Clips by id or name; none, what is selected: the clips, or the part of them the time selection holds. */
type Asked = unknown;

export interface Clips {
  /** Plays clips again (`true`), or keeps them silent where they are; none given, the other one. */
  activate: (
    on?: boolean,
    clips?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly agent: AgentFace;
  /** Where its copies go, if it has one. */
  readonly clipboard?: Clipboard;
  /** Draws clips in a colour, or `"none"`. */
  color: (
    color: unknown,
    clips?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  readonly confirm?: string;
  /** Joins clips into one a track, which plays them as they were: clips of notes into one of their notes, when `joinNotes` says how, others as its parts. */
  consolidate: (clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Copies clips, or what the time selection holds of them, to the clipboard. */
  copy: (clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Copies clips, or what the time selection holds of them, and takes them off: a gap is left. */
  cut: (clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Copies clips, or the stretch of time selected, right after themselves, and selects the copies. */
  duplicate: (clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Fades clips in and out, and crossfades the ones that meet: over a length, or as far as the time selection goes over their edges. */
  fade: (
    length?: unknown,
    clips?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Sets clips' own gain, in dB from -70 to +24: what they play is that much louder or quieter, before their track's fader. Notes have none. */
  gain: (db: unknown, clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  readonly id: string;
  readonly label: string;
  /** Loops clips (`true`), each over what it shows, so that past its end it plays it again and again; or plays them once (`false`); none given, the other one. */
  loop: (on?: boolean, clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Where a clip loops, its kind's way too: what its Loop switch shows. */
  loopOf: (clip: Item) => readonly [number, number] | undefined;
  /** Puts the clips copied where the selection starts, or at a place, over what is there, and selects them. */
  paste: (at?: unknown, origin?: ChangeOrigin) => ModelCallResult;
  remove: (clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  rename: (
    name: unknown,
    clips?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Plays clips backwards, or forwards again. */
  reverse: (clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** Cuts the clips at a place, or where the insert marker is, or at both ends of the time selection. */
  split: (
    at?: unknown,
    clips?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** Swings clips of notes, 0 to 100 (0 straight): each note on an off-beat of `step` (0.25 sixteenths, or 0.5 eighths; left out, each clip's own, sixteenths at first) late by up to a third of a step, on the song's grid, the notes kept where they are written. */
  swing: (
    amount: unknown,
    clips?: Asked,
    origin?: ChangeOrigin,
    step?: unknown
  ) => ModelCallResult;
  /** Plays clips that many semitones up or down, -48 to +48: 0 plays them as written. A clip of sound transposes in Beats or Tones, its speed kept. */
  transpose: (
    semitones: unknown,
    clips?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
  /** Takes off clips' fades and crossfades, or the ones the time selection goes over. */
  unfade: (clips?: Asked, origin?: ChangeOrigin) => ModelCallResult;
  /** How clips of sound play at another tempo than their recording's: `repitch`, their pitch moving with their speed; `beats`, in slices that keep their attacks; `tones`, in grains that keep a held note. */
  warp: (
    mode: unknown,
    clips?: Asked,
    origin?: ChangeOrigin
  ) => ModelCallResult;
}

/** A stretch of a clip: the whole of it, or what the time selection holds. */
interface Stretch {
  from: number;
  item: Item;
  to: number;
}

const refuse = (error: string) => ({ error, ok: false as const });
const endOf = (item: Item) => item.start + item.length;
const anewOf = ({ id: _, ...item }: Item) => item;

/**
 * The edits that put `pieces` in a clip's place: the first keeps its id, so
 * what names the clip follows it.
 */
function replaced(item: Item, pieces: readonly Item[]): Edit[] {
  const [first, ...others] = pieces;
  return first
    ? [
        { fields: anewOf(first), id: item.id, type: "set" },
        ...others.map((each) => ({ item: anewOf(each), type: "add" as const })),
      ]
    : [{ id: item.id, type: "remove" }];
}

/** A clip cut around a stretch of it, `change` saying what that stretch becomes: none, and it is taken off. `cut` fades the edges it makes. */
function around(
  { from, item, to }: Stretch,
  change: (piece: Item) => Item | undefined,
  cut?: (at: number) => number
): Edit[] {
  const inside = change(pieceOf(item, from, to, cut));
  return replaced(
    item,
    [
      from > item.start ? pieceOf(item, item.start, from, cut) : undefined,
      inside,
      to < endOf(item) ? pieceOf(item, to, endOf(item), cut) : undefined,
    ].filter((each) => each !== undefined)
  );
}

/** What a clip joined from others keeps of the first: its color, its scale and its swing. */
const keptOf = ({ color, scale, swing, swingStep }: Item): Partial<Item> =>
  Object.fromEntries(
    Object.entries({ color, scale, swing, swingStep }).filter(
      ([, value]) => value !== undefined
    )
  );

/**
 * What is done to an arrangement's clips, with no framework and no DOM: each
 * is asked of the clips named or of what is selected, a stretch of time
 * cutting the clips at its ends, and is one change of the sequence, one step
 * of undo, that a guard can refuse. A person's keys and an agent ask the same.
 */
export function createClips(options: {
  /** Makes the commits of several models one step: a history's `batch`. */
  batch?: <T>(run: () => T) => T;
  /** Where copies go: without it, the clips are not copied, cut or pasted. */
  clipboard?: Clipboard;
  confirm?: string;
  id?: string;
  label?: string;
  /** Makes the notes the clips of notes `parts` play one source, and gives its id (`Sources.join`), or none when one plays a sound: without it, a clip joined plays its parts. */
  joinNotes?: (
    parts: readonly Item[],
    made: { lane: string; length: number; name: string },
    origin: ChangeOrigin
  ) => string | undefined;
  /** Where a clip loops, its kind's way too: without it, only a clip's own loop. */
  loopOf?: (clip: Item) => readonly [number, number] | undefined;
  /** Hears each edit made, once it is. */
  onEdit?: (edit: ClipEdit) => void;
  places: Places;
  selection: Selection;
  sequence: Sequence;
  /** The fade an edge a cut makes in a clip of sound gets at a place, in beats (CLP-006): none without it. */
  edgeFade?: (at: number) => number;
  /** Whether a clip plays a sound, which alone fades and reverses: notes do neither. Without it, every clip does. */
  soundOf?: (clip: Item) => boolean;
}): Clips {
  const { clipboard, joinNotes, onEdit, places, selection, sequence } = options;
  const batch = options.batch ?? (<T>(run: () => T) => run());
  const { nameOf, parse } = places;
  const loopOf = options.loopOf ?? ((clip: Item) => clip.loop ?? undefined);
  const soundOf = options.soundOf ?? (() => true);
  /** What fades the edges a cut makes in a clip: one of sound only. */
  const fadeOf = (item: Item) => (soundOf(item) ? options.edgeFade : undefined);
  /** The piece of a clip from `from` to `to`, a clip of sound faded at the edges the cut makes. */
  const cutOf = (item: Item, from: number, to: number) =>
    pieceOf(item, from, to, fadeOf(item));

  /** The clips named, whole. */
  const named = (
    asked: unknown
  ): ReturnType<typeof refuse> | { found: Item[] } => {
    const items = sequence.get();
    const found: Item[] = [];
    for (const each of [asked].flat()) {
      const item =
        items.find((one) => one.id === each) ??
        items.find((one) => one.name === each);
      if (!item) {
        return refuse(`No clip is ${JSON.stringify(each)}.`);
      }
      found.push(item);
    }
    return { found };
  };
  const whole = (items: readonly Item[]): Stretch[] =>
    items.map((item) => ({ from: item.start, item, to: endOf(item) }));

  /** What is asked for: the clips named, the clips selected, or what the time selection holds of each. */
  const stretches = (
    asked: Asked
  ): ReturnType<typeof refuse> | { found: Stretch[] } => {
    if (asked !== undefined) {
      const clips = named(asked);
      return "error" in clips ? clips : { found: whole(clips.found) };
    }
    const held = new Set(sequence.selection());
    if (held.size > 0) {
      return {
        found: whole(sequence.get().filter((item) => held.has(item.id))),
      };
    }
    const { range, tracks } = selection.get();
    if (!range) {
      return refuse(
        "Nothing is selected: select clips or time, or name clips."
      );
    }
    const found = sequence
      .get()
      .filter(
        (item) =>
          tracks.includes(item.lane) &&
          item.start < range[1] &&
          endOf(item) > range[0]
      )
      .map((item) => ({
        from: Math.max(range[0], item.start),
        item,
        to: Math.min(range[1], endOf(item)),
      }));
    return found.length > 0
      ? { found }
      : refuse(
          `No clip is between ${nameOf(range[0])} and ${nameOf(range[1])} on the tracks selected.`
        );
  };

  /** The time selection when it is what is asked for: no clip is named, and none selected. */
  const timeAsked = (asked: Asked) =>
    asked === undefined && sequence.selection().length === 0
      ? selection.get().range
      : null;

  /** Makes the edits as one change, and says it. */
  const make = (
    type: ClipEdit["type"],
    edits: readonly Edit[],
    clips: readonly Stretch[],
    origin: ChangeOrigin
  ) => {
    const source = origin.source ?? ("programmatic" as Source);
    const result = sequence.edit(edits, { reason: type, source });
    if (result.ok) {
      onEdit?.({ clips: clips.map(({ item }) => item.id), source, type });
    }
    return result;
  };

  /** Changes what is asked for, each clip cut around it. */
  /** What is asked for of the clips of sound, or why not when it is all notes. */
  const sounds = (asked: Asked, refused: string) => {
    const clips = stretches(asked);
    if ("error" in clips) {
      return clips;
    }
    const found = clips.found.filter(({ item }) => soundOf(item));
    return found.length > 0 ? { found } : refuse(refused);
  };

  const change = (
    type: ClipEdit["type"],
    asked: Asked,
    origin: ChangeOrigin,
    how: (piece: Item) => Item | undefined
  ) => {
    const clips = stretches(asked);
    return "error" in clips
      ? clips
      : make(
          type,
          clips.found.flatMap((each) => around(each, how, fadeOf(each.item))),
          clips.found,
          origin
        );
  };

  /** Changes every clip asked for, whole: a name or a colour cuts nothing. */
  const dress = (
    type: ClipEdit["type"],
    asked: Asked,
    origin: ChangeOrigin,
    fields: Partial<Item>
  ) => {
    const clips = stretches(asked);
    return "error" in clips
      ? clips
      : make(
          type,
          clips.found.map(({ item }) => ({ fields, id: item.id, type: "set" })),
          clips.found,
          origin
        );
  };

  const split: Clips["split"] = (at, asked, origin = {}) => {
    const { marker, range, tracks } = selection.get();
    const place = at === undefined ? marker : parse(at);
    if (place === undefined) {
      return refuse(`${POSITION_TAKES} ${JSON.stringify(at)} is not.`);
    }
    const clips =
      asked === undefined
        ? { found: sequence.get().filter((item) => tracks.includes(item.lane)) }
        : named(asked);
    if ("error" in clips) {
      return clips;
    }
    const cuts = at === undefined && range ? range : [place];
    const within = (item: Item) =>
      cuts.filter((each) => each > item.start && each < endOf(item));
    const cut = clips.found.filter((item) => within(item).length > 0);
    if (cut.length === 0) {
      return refuse(`No clip to cut at ${cuts.map(nameOf).join(" or ")}.`);
    }
    return make(
      "split",
      cut.flatMap((item) => {
        const edges = [item.start, ...within(item), endOf(item)];
        return replaced(
          item,
          edges
            .slice(1)
            .map((to, index) => cutOf(item, edges[index] as number, to))
        );
      }),
      whole(cut),
      origin
    );
  };

  const duplicate: Clips["duplicate"] = (asked, origin = {}) => {
    const clips = stretches(asked);
    if ("error" in clips) {
      return clips;
    }
    const { tracks } = selection.get();
    const end = sequence.length();
    const time = timeAsked(asked);
    const from = time?.[0] ?? Math.min(...clips.found.map((each) => each.from));
    const to = time?.[1] ?? Math.max(...clips.found.map((each) => each.to));
    const copies = clips.found
      .map((each) => {
        const piece = cutOf(each.item, each.from, each.to);
        const moved = { ...piece, start: piece.start + to - from };
        return moved.start < end ? pieceOf(moved, moved.start, end) : undefined;
      })
      .filter((each) => each !== undefined);
    if (copies.length === 0) {
      return refuse(
        `No room after ${nameOf(to)}: the arrangement ends at ${nameOf(end)}.`
      );
    }
    const result = make(
      "duplicate",
      copies.map((item) => ({ item: anewOf(item), type: "add" })),
      clips.found,
      origin
    );
    if (result.ok) {
      if (time) {
        selection.select(to, Math.min(end, to + to - from), tracks, origin);
      } else {
        selection.selectClips(result.added, origin);
      }
    }
    return result;
  };

  const consolidate: Clips["consolidate"] = (asked, origin = {}) => {
    const clips = stretches(asked);
    if ("error" in clips) {
      return clips;
    }
    const time = timeAsked(asked);
    // The notes made for each track and the clips that play them are one step.
    const result = batch(() => {
      const edits: Edit[] = [];
      const joined: Stretch[] = [];
      for (const lane of new Set(clips.found.map(({ item }) => item.lane))) {
        const own = clips.found.filter(({ item }) => item.lane === lane);
        const from = time?.[0] ?? Math.min(...own.map((each) => each.from));
        const to = time?.[1] ?? Math.max(...own.map((each) => each.to));
        // What lies between two clips joined is joined too: a track plays one clip at a time.
        const under = sequence
          .get()
          .filter(
            (item) =>
              item.lane === lane && item.start < to && endOf(item) > from
          )
          .map((item) => ({
            from: Math.max(from, item.start),
            item,
            to: Math.min(to, endOf(item)),
          }));
        const parts = under.map((each) => {
          const piece = pieceOf(each.item, each.from, each.to);
          return { ...piece, start: piece.start - from };
        });
        const [first] = under;
        if (!first) {
          continue;
        }
        joined.push(...under);
        const name = first.item.name ?? "Clip";
        const source = joinNotes?.(
          parts,
          { lane, length: to - from, name },
          { ...origin, reason: "consolidate" }
        );
        edits.push(
          ...under.flatMap((each) =>
            around(each, () => undefined, fadeOf(each.item))
          ),
          {
            item: {
              ...keptOf(first.item),
              lane,
              length: to - from,
              name,
              ...(source === undefined ? { parts } : { source }),
              start: from,
            },
            type: "add",
          }
        );
      }
      return make("consolidate", edits, joined, origin);
    });
    if (result.ok && !time) {
      selection.selectClips(result.added, origin);
    }
    return result;
  };

  const activate: Clips["activate"] = (on, asked, origin = {}) => {
    const clips = stretches(asked);
    if ("error" in clips) {
      return clips;
    }
    const active = on ?? clips.found.every(({ item }) => item.muted === true);
    return change(
      active ? "activate" : "deactivate",
      asked,
      origin,
      (piece) => ({ ...piece, muted: !active })
    );
  };

  /** What a clip's loop becomes: over what it shows, switched on; switched off, its start brought back into its source. */
  const loopFields = (item: Item, looping: boolean): Partial<Item> => {
    const now = loopOf(item);
    const offset = item.offset ?? 0;
    if (looping) {
      return now ? {} : { loop: [offset, offset + item.length] };
    }
    if (!now) {
      return {};
    }
    const [start, end] = now;
    return {
      loop: null,
      offset:
        offset < end ? offset : start + ((offset - start) % (end - start)),
    };
  };

  const loop: Clips["loop"] = (on, asked, origin = {}) => {
    const clips = stretches(asked);
    if ("error" in clips) {
      return clips;
    }
    const looping =
      on ?? clips.found.some(({ item }) => loopOf(item) === undefined);
    return make(
      looping ? "loop" : "unloop",
      clips.found.map(({ item }) => ({
        fields: loopFields(item, looping),
        id: item.id,
        type: "set",
      })),
      clips.found,
      origin
    );
  };

  const reverse: Clips["reverse"] = (asked, origin = {}) => {
    const clips = sounds(
      asked,
      "Notes do not reverse: only a clip of sound plays backwards."
    );
    return "error" in clips
      ? clips
      : make(
          "reverse",
          clips.found.flatMap((each) =>
            around(
              each,
              (piece) => ({ ...piece, reversed: !piece.reversed }),
              fadeOf(each.item)
            )
          ),
          clips.found,
          origin
        );
  };

  const gain: Clips["gain"] = (db, asked, origin = {}) => {
    if (
      typeof db !== "number" ||
      !Number.isFinite(db) ||
      db < GAIN_RANGE[0] ||
      db > GAIN_RANGE[1]
    ) {
      return refuse(
        `A clip's gain is a number of dB from ${GAIN_RANGE[0]} to +${GAIN_RANGE[1]}. ${JSON.stringify(db)} is not.`
      );
    }
    const clips = sounds(
      asked,
      "Notes have no gain of their own: only a clip of sound does."
    );
    return "error" in clips
      ? clips
      : make(
          "gain",
          clips.found.map(({ item }) => ({
            fields: { gain: db === 0 ? undefined : db },
            id: item.id,
            type: "set",
          })),
          clips.found,
          origin
        );
  };

  const swing: Clips["swing"] = (amount, asked, origin, step) => {
    if (
      typeof amount !== "number" ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > 100
    ) {
      return refuse(
        `A clip's swing is a number from 0 to 100. ${JSON.stringify(amount)} is not.`
      );
    }
    if (step !== undefined && step !== 0.25 && step !== 0.5) {
      return refuse(
        `A clip swings by sixteenths (0.25) or eighths (0.5). ${JSON.stringify(step)} is neither.`
      );
    }
    const clips = stretches(asked);
    if ("error" in clips) {
      return clips;
    }
    const found = clips.found.filter(({ item }) => !soundOf(item));
    return found.length > 0
      ? make(
          "swing",
          found.map(({ item }) => ({
            fields: {
              swing: amount === 0 ? undefined : amount,
              swingStep: (step ?? item.swingStep) === 0.5 ? 0.5 : undefined,
            },
            id: item.id,
            type: "set",
          })),
          found,
          origin ?? {}
        )
      : refuse("A clip of sound has no swing: only a clip of notes does.");
  };

  const warp: Clips["warp"] = (mode, asked, origin = {}) => {
    if (!WARP_MODES.includes(mode as WarpMode)) {
      return refuse(
        `A clip plays in ${WARP_MODES.join(", ")}. ${JSON.stringify(mode)} is none of them.`
      );
    }
    const clips = sounds(
      asked,
      "Notes have no warp: only a clip of sound plays at another tempo."
    );
    return "error" in clips
      ? clips
      : make(
          "warp",
          clips.found.map(({ item }) => ({
            fields: {
              warp: mode === "repitch" ? undefined : (mode as WarpMode),
            },
            id: item.id,
            type: "set",
          })),
          clips.found,
          origin
        );
  };

  const transpose: Clips["transpose"] = (semitones, asked, origin = {}) => {
    if (
      !Number.isInteger(semitones) ||
      (semitones as number) < TRANSPOSE_RANGE[0] ||
      (semitones as number) > TRANSPOSE_RANGE[1]
    ) {
      return refuse(
        `A clip is transposed by a whole number of semitones from ${TRANSPOSE_RANGE[0]} to +${TRANSPOSE_RANGE[1]}. ${JSON.stringify(semitones)} is not.`
      );
    }
    const clips = stretches(asked);
    if ("error" in clips) {
      return clips;
    }
    // A sound keeps its speed only in Beats or Tones: in Repitch, its pitch is its speed's.
    const found = clips.found.filter(
      ({ item }) => !soundOf(item) || (item.warp ?? "repitch") !== "repitch"
    );
    return found.length > 0
      ? make(
          "transpose",
          found.map(({ item }) => ({
            fields: {
              transpose: semitones === 0 ? undefined : (semitones as number),
            },
            id: item.id,
            type: "set",
          })),
          found,
          origin
        )
      : refuse(
          "A clip of sound transposes in Beats or Tones: in Repitch its pitch moves with its speed. Set its warp first."
        );
  };

  const remove: Clips["remove"] = (asked, origin = {}) =>
    change("remove", asked, origin, () => undefined);

  /** A copy of what is asked for, each piece from where the first starts, or why not. */
  const copied = (asked: Asked) => {
    if (!clipboard) {
      return refuse("These clips have no clipboard.");
    }
    const clips = stretches(asked);
    if ("error" in clips) {
      return clips;
    }
    const time = timeAsked(asked);
    const from = time?.[0] ?? Math.min(...clips.found.map((each) => each.from));
    const to = time?.[1] ?? Math.max(...clips.found.map((each) => each.to));
    const lanes = sequence.lanes().map((lane) => lane.id);
    const used = clips.found.map(({ item }) => lanes.indexOf(item.lane));
    return {
      copy: {
        clips: clips.found.map((each) => {
          const piece = cutOf(each.item, each.from, each.to);
          return { ...piece, start: piece.start - from };
        }),
        length: to - from,
        markers: [],
        signatures: [],
        tempi: [],
        time: false,
        // The tracks selected, or the ones from the first clip's to the last's.
        tracks: time
          ? selection.get().tracks
          : lanes.slice(Math.min(...used), Math.max(...used) + 1),
      },
      found: clips.found,
    };
  };

  const copy: Clips["copy"] = (asked, origin = {}) => {
    const held = copied(asked);
    if ("error" in held) {
      return held;
    }
    clipboard?.put(held.copy, {
      reason: "copy",
      source: origin.source ?? "programmatic",
    });
    return { copied: held.copy.clips.length, ok: true };
  };

  const cut: Clips["cut"] = (asked, origin = {}) => {
    const held = copied(asked);
    if ("error" in held) {
      return held;
    }
    const result = make(
      "cut",
      held.found.flatMap((each) =>
        around(each, () => undefined, fadeOf(each.item))
      ),
      held.found,
      origin
    );
    if (result.ok) {
      clipboard?.put(held.copy, {
        reason: "cut",
        source: origin.source ?? "programmatic",
      });
    }
    return result;
  };

  const paste: Clips["paste"] = (at, origin = {}) => {
    const held = clipboard?.get();
    if (!held) {
      return refuse("Nothing is copied: copy clips first.");
    }
    if (held.clips.length === 0 && held.points) {
      return refuse(
        "The copy is of automation: paste it on an automation lane."
      );
    }
    const place =
      at === undefined
        ? (selection.span()?.[0] ?? selection.get().marker)
        : parse(at);
    if (place === undefined) {
      return refuse(`${POSITION_TAKES} ${JSON.stringify(at)} is not.`);
    }
    const end = sequence.length();
    const trackOf = tracksFor(
      held,
      sequence.lanes().map((lane) => lane.id),
      selection.get().tracks[0]
    );
    const copies = held.clips.flatMap((item) => {
      const lane = trackOf(item.lane);
      const moved = { ...item, lane: lane ?? "", start: item.start + place };
      return lane !== undefined && moved.start < end
        ? [anewOf(pieceOf(moved, moved.start, end))]
        : [];
    });
    if (copies.length === 0) {
      return refuse(
        `No room at ${nameOf(place)}: the arrangement ends at ${nameOf(end)}.`
      );
    }
    const result = make(
      "paste",
      copies.map((item) => ({ item, type: "add" as const })),
      [],
      origin
    );
    if (result.ok) {
      selection.selectClips(result.added, origin);
    }
    return result;
  };

  /** Changes the fades of what is asked for, as `how` says of the clips, the time selection when that is it. */
  const refade = (
    type: "fade" | "unfade",
    asked: Asked,
    origin: ChangeOrigin,
    how: (
      found: readonly Item[],
      time: readonly [number, number] | null
    ) => Item[]
  ) => {
    const clips = sounds(
      asked,
      "Notes have no fades: only a clip of sound fades in and out."
    );
    if ("error" in clips) {
      return clips;
    }
    const changed = how(
      clips.found.map(({ item }) => item).sort((a, b) => a.start - b.start),
      timeAsked(asked)
    );
    return changed.length > 0
      ? make(
          type,
          changed.map((item) => ({
            fields: { crossfade: undefined, ...anewOf(item) },
            id: item.id,
            type: "set",
          })),
          clips.found,
          origin
        )
      : refuse(
          type === "fade"
            ? "No clip's edge is in what is selected."
            : "No fade is in what is selected."
        );
  };

  const fade: Clips["fade"] = (asked, wanted, origin = {}) => {
    const length =
      asked === undefined
        ? undefined
        : beatsLong(asked, sequence.spec.signature ?? DEFAULT_TEMPO);
    return asked === undefined || (length !== undefined && length > 0)
      ? refade("fade", wanted, origin, (found, time) =>
          faded(sequence.get(), found, time, length)
        )
      : refuse(`${LENGTH_TAKES} ${JSON.stringify(asked)} is not.`);
  };

  const unfade: Clips["unfade"] = (asked, origin = {}) =>
    refade("unfade", asked, origin, (found, time) =>
      unfaded(sequence.get(), found, time)
    );

  const rename: Clips["rename"] = (name, asked, origin = {}) =>
    typeof name === "string" && name.trim()
      ? dress("rename", asked, origin, { name: name.trim() })
      : refuse(`A clip's name is text. ${JSON.stringify(name)} is not.`);

  const color: Clips["color"] = (wanted, asked, origin = {}) =>
    wanted === "none" || wearable(wanted)
      ? dress("color", asked, origin, {
          color:
            wanted === "none"
              ? undefined
              : (wanted.toLowerCase() as ClipColor | OwnColor),
        })
      : refuse(
          `A clip's colour is one of ${CLIP_COLORS.join(", ")}, a hex such as #3e63dd, or none. ${JSON.stringify(wanted)} is not.`
        );

  return {
    activate,
    agent: {
      actions: [
        "split",
        "duplicate",
        "remove",
        "consolidate",
        "reverse",
        "rename",
        "color",
        "activate",
        "deactivate",
        "loop",
        "unloop",
        "fade",
        "unfade",
        "gain",
        "transpose",
        "warp",
        "swing",
        ...(clipboard ? ["copy", "cut", "paste"] : []),
      ],
      call: (action, args, origin) => {
        switch (action) {
          case "copy":
            return copy(args[0], origin);
          case "cut":
            return cut(args[0], origin);
          case "paste":
            return paste(args[0], origin);
          case "split":
            return split(args[0], args[1], origin);
          case "duplicate":
            return duplicate(args[0], origin);
          case "remove":
            return remove(args[0], origin);
          case "consolidate":
            return consolidate(args[0], origin);
          case "reverse":
            return reverse(args[0], origin);
          case "fade":
            return fade(args[0], args[1], origin);
          case "unfade":
            return unfade(args[0], origin);
          case "gain":
            return gain(args[0], args[1], origin);
          case "transpose":
            return transpose(args[0], args[1], origin);
          case "warp":
            return warp(args[0], args[1], origin);
          case "swing":
            return swing(args[0], args[1], origin, args[2]);
          case "rename":
            return rename(args[0], args[1], origin);
          case "color":
            return color(args[0], args[1], origin);
          case "loop":
          case "unloop":
            return loop(action === "loop", args[0], origin);
          default:
            return activate(action === "activate", args[0], origin);
        }
      },
      component: "clips",
      read: () => ({
        colors: [...CLIP_COLORS, "none", "a hex such as #3e63dd"],
        warps: WARP_MODES,
      }),
    },
    clipboard,
    color,
    confirm: options.confirm,
    consolidate,
    copy,
    cut,
    duplicate,
    fade,
    gain,
    id: options.id ?? "clips",
    label: options.label ?? "Clips",
    loop,
    loopOf,
    paste,
    remove,
    rename,
    reverse,
    split,
    transpose,
    // What it changes is the sequence's.
    subscribe: sequence.subscribe,
    swing,
    unfade,
    warp,
  };
}