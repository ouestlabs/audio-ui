import {
  type TimelineWindow,
  windowAt,
} from "@/components/audio-ui/timeline/core/window";
import {
  lookRefused,
  sameLook,
  WAVE_LOOK,
  WAVE_LOOKS,
  type WaveformWaveLook,
} from "@/components/audio-ui/waveform/core/look";
import type {
  AgentFace,
  ModelCallResult,
  ModelChange,
  Source,
} from "@/models/model";
import type { ChangeOrigin } from "@/models/parameter";
import type { Sequence } from "@/models/sequence";
import { type Places, POSITION_TAKES } from "@/models/time";

/** The shortest window, in beats: a sixteenth note. */
const SHORTEST = 0.25;

/** Whether a timeline shows `asked`, its scroll rounded to a pixel: 7.999 is the 8 it was asked for, not the sixteenth before. */
const isNear = (range: TimelineWindow, asked: TimelineWindow) => {
  const slack = (asked[1] - asked[0]) / 200;
  return (
    Math.abs(range[0] - asked[0]) < slack &&
    Math.abs(range[1] - asked[1]) < slack
  );
};

/** What an audio clip's sound can look like: the waveform's looks but its weighting, which its clips do not draw. */
export const CLIP_LOOKS = {
  color: WAVE_LOOKS.color,
  fill: WAVE_LOOKS.fill,
  lanes: WAVE_LOOKS.lanes,
  map: WAVE_LOOKS.map,
} as const;

export interface View {
  readonly agent: AgentFace;
  /** The last window asked for, a new array each time: what a timeline's `reveal` takes. */
  asked: () => TimelineWindow | undefined;
  readonly id: string;
  readonly label: string;
  /** How the audio clips draw their sound: the waveform's look, one for every clip. */
  look: () => WaveformWaveLook;
  /** The timeline showed another window: what its `onRangeChange` reports. */
  report: (range: TimelineWindow) => void;
  /** Moves the window, as long as it is, to start at `at`. */
  scrollTo: (at: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Shows `[from, to]`, two positions. */
  show: (from: unknown, to: unknown, origin?: ChangeOrigin) => ModelCallResult;
  showAll: (origin?: ChangeOrigin) => ModelCallResult;
  /** The window shown, in beats. */
  shown: () => TimelineWindow;
  subscribe: (listener: (change: ModelChange) => void) => () => void;
  /** Draws the audio clips' sound in another look: the keys given, over the look worn. */
  wear: (look: unknown, origin?: ChangeOrigin) => ModelCallResult;
  /** Shows the window shown before the last `zoomToSelection`. */
  zoomBack: (origin?: ChangeOrigin) => ModelCallResult;
  /** Shows half as much, around the middle. */
  zoomIn: (origin?: ChangeOrigin) => ModelCallResult;
  /** Shows twice as much, around the middle. */
  zoomOut: (origin?: ChangeOrigin) => ModelCallResult;
  /** Shows the selection, keeping the window shown for `zoomBack`. */
  zoomToSelection: (origin?: ChangeOrigin) => ModelCallResult;
}

/**
 * The window of the song a timeline shows, with no framework and no DOM: an
 * agent reads it in bars and moves it, a person scrolls and zooms it on the
 * timeline, which reports it back. Each move is asked of the timeline through
 * `asked`, its `reveal`.
 */
export function createView(options: {
  /** The arrangement's length, in beats: its places' length, when they have one, is read in its place. */
  duration: number;
  id?: string;
  label?: string;
  places: Places;
  /** How the audio clips draw their sound, at first; `false` for a view that draws none, which has no look. */
  look?: Partial<WaveformWaveLook> | false;
  /** What the window shows as an agent reads it, its `picture`: each track's clips and how loud it is. */
  picture?: (shown: TimelineWindow) => unknown;
  /** What is selected, `[from, to]` in beats, or `null`. */
  selection: () => TimelineWindow | null;
}): View {
  const { places, selection } = options;
  const { nameOf, parse } = places;
  const duration = () => places.length?.() ?? options.duration;
  let shown: TimelineWindow = [0, duration()];
  let asked: TimelineWindow | undefined;
  const before: TimelineWindow[] = [];
  const listeners = new Set<(change: ModelChange) => void>();
  let look: WaveformWaveLook = { ...WAVE_LOOK, ...(options.look || {}) };
  const looks = options.look !== false;

  const named = ([from, to]: TimelineWindow) =>
    `${nameOf(from)} to ${nameOf(to)}`;

  const tell = (origin: ChangeOrigin, reason: string, previous: unknown) => {
    const change = {
      previous,
      reason: origin.reason ?? reason,
      source: origin.source ?? ("programmatic" as Source),
      value: shown,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
  };

  const ask = (
    [from, to]: TimelineWindow,
    origin: ChangeOrigin,
    reason: string
  ): ModelCallResult => {
    const length = Math.max(SHORTEST, to - from);
    const next = windowAt(from, length, duration());
    const previous = shown;
    asked = next;
    shown = next;
    tell(origin, reason, previous);
    return { ok: true, shown: named(next) };
  };

  const middle = () => (shown[0] + shown[1]) / 2;
  const length = () => shown[1] - shown[0];

  const show = (from: unknown, to: unknown, origin: ChangeOrigin = {}) => {
    const start = parse(from);
    const end = parse(to);
    if (start === undefined || end === undefined) {
      return {
        error: `show takes a start and an end. ${POSITION_TAKES} ${JSON.stringify(start === undefined ? from : to)} is not.`,
        ok: false as const,
      };
    }
    if (end <= start) {
      return {
        error: `The end, ${nameOf(end)}, must come after the start, ${nameOf(start)}.`,
        ok: false as const,
      };
    }
    return ask([start, end], origin, "show");
  };

  const showAll = (origin: ChangeOrigin = {}) =>
    ask([0, duration()], origin, "showAll");
  const zoomIn = (origin: ChangeOrigin = {}) =>
    ask([middle() - length() / 4, middle() + length() / 4], origin, "zoomIn");
  const zoomOut = (origin: ChangeOrigin = {}) =>
    ask([middle() - length(), middle() + length()], origin, "zoomOut");
  const scrollTo = (at: unknown, origin: ChangeOrigin = {}) => {
    const start = parse(at);
    if (start === undefined) {
      return {
        error: `scrollTo takes a position. ${POSITION_TAKES} ${JSON.stringify(at)} is not.`,
        ok: false as const,
      };
    }
    return ask([start, start + length()], origin, "scrollTo");
  };
  const zoomToSelection = (origin: ChangeOrigin = {}) => {
    const span = selection();
    if (!span) {
      return { error: "Nothing is selected.", ok: false as const };
    }
    // Asked twice, it goes back to the window before both.
    if (!isNear(shown, span)) {
      before.push(shown);
    }
    return ask(span, origin, "zoomToSelection");
  };
  const zoomBack = (origin: ChangeOrigin = {}) => {
    const back = before.pop();
    if (!back) {
      return {
        error: "No window to go back to: zoomToSelection keeps one.",
        ok: false as const,
      };
    }
    return ask(back, origin, "zoomBack");
  };

  const wear = (wanted: unknown, origin: ChangeOrigin = {}) => {
    if (
      typeof wanted !== "object" ||
      wanted === null ||
      Array.isArray(wanted)
    ) {
      return {
        error: `look takes the keys to change, such as { fill: "rms" }. Keys: ${Object.keys(CLIP_LOOKS).join(", ")}.`,
        ok: false as const,
      };
    }
    const refused = lookRefused(wanted, CLIP_LOOKS);
    if (refused) {
      return { error: refused, ok: false as const };
    }
    const next = { ...look, ...wanted };
    if (sameLook(next, look)) {
      return { look, ok: true as const };
    }
    const previous = look;
    look = next;
    const change = {
      previous,
      reason: origin.reason ?? "look",
      source: origin.source ?? ("programmatic" as Source),
      value: look,
    };
    for (const listener of listeners) {
      listener({ ...change, gesture: false, type: "change" });
      listener({ ...change, type: "commit" });
    }
    return { look, ok: true as const };
  };

  return {
    agent: {
      actions: [
        "show",
        "showAll",
        "zoomIn",
        "zoomOut",
        "scrollTo",
        "zoomToSelection",
        "zoomBack",
        ...(looks ? ["look"] : []),
      ],
      call: (action, args, origin) => {
        switch (action) {
          case "show":
            return show(args[0], args[1], origin);
          case "showAll":
            return showAll(origin);
          case "zoomIn":
            return zoomIn(origin);
          case "zoomOut":
            return zoomOut(origin);
          case "scrollTo":
            return scrollTo(args[0], origin);
          case "zoomToSelection":
            return zoomToSelection(origin);
          case "look":
            return wear(args[0], origin);
          default:
            return zoomBack(origin);
        }
      },
      component: "view",
      read: () => ({
        ...(looks
          ? {
              look: {
                color: look.color,
                fill: look.fill,
                lanes: look.lanes,
                map: look.map,
              },
              looks: CLIP_LOOKS,
            }
          : {}),
        ...(options.picture ? { picture: options.picture(shown) } : {}),
        shown: named(shown),
      }),
    },
    asked: () => asked,
    id: options.id ?? "view",
    label: options.label ?? "View",
    look: () => look,
    report: (range) => {
      const next = asked && isNear(range, asked) ? asked : range;
      if (next[0] === shown[0] && next[1] === shown[1]) {
        return;
      }
      const previous = shown;
      shown = [next[0], next[1]];
      tell({ source: "user" }, "scroll", previous);
    },
    scrollTo,
    show,
    showAll,
    shown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    zoomBack,
    zoomIn,
    zoomOut,
    wear,
    zoomToSelection,
  };
}

/** What a sequence has selected, from the first selected item's start to the last one's end, or `null`. */
export function selectionOf(
  sequence: Pick<Sequence, "get" | "selection">
): TimelineWindow | null {
  const chosen = new Set(sequence.selection());
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const item of sequence.get()) {
    if (chosen.has(item.id)) {
      from = Math.min(from, item.start);
      to = Math.max(to, item.start + item.length);
    }
  }
  return to > from ? [from, to] : null;
}
