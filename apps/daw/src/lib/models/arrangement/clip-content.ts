import { createSpectralStretches } from "@/lib/engine/analysis/tint";
import {
  createSharedWaveform,
  type WaveformStretch,
  type WaveLook,
  watchColor,
} from "@/lib/webgl/editor";
import type { ModelChange } from "../model";
import type { Item, Sequence } from "../sequence";
import {
  lengthOf,
  loopTurns,
  type NoteShown,
  playedIn,
  type Sources,
  secondsOf,
} from "../sources";
import type { View } from "../view";
import { watchRows } from "./gestures";

/** Where a clip's content is drawn: under its title bar, to its bottom, in its colour, taking no press. */
export const CLIP_CONTENT_CLASS =
  "pointer-events-none absolute inset-x-0 bottom-0 top-(--clip-fade-top) overflow-clip text-primary";

const CONTENT = "[data-clip-content]";
const CANVAS_CLASS = "absolute top-0 h-full";

/** Where a clip's loop marks its turns: over the whole clip, its title bar too, taking no press. */
export const CLIP_TURNS_CLASS = "pointer-events-none absolute inset-0 z-20";
const TURNS = "[data-clip-turns]";
/** A turn of a clip's loop: a notch cut in its title bar, and a fine line down what it plays. */
const TURN_CLASS =
  "absolute inset-y-0 w-0 before:absolute before:top-0 before:size-2 before:-translate-x-1/2 before:bg-background before:[clip-path:polygon(0_0,100%_0,50%_100%)] after:absolute after:top-(--clip-fade-top) after:bottom-0 after:w-px after:-translate-x-1/2 after:bg-primary/40";

/** Marks each turn in `host`, at its share of the clip's width, so a zoom draws nothing anew; the marks kept from one paint to the next. */
export function markTurns(host: HTMLElement, shares: readonly number[]) {
  shares.forEach((share, index) => {
    let mark = host.children[index] as HTMLElement | undefined;
    if (!mark) {
      mark = document.createElement("span");
      mark.className = TURN_CLASS;
      mark.setAttribute("data-clip-turn", "");
      host.appendChild(mark);
    }
    mark.style.left = `${share * 100}%`;
  });
  while (host.children.length > shares.length) {
    host.lastElementChild?.remove();
  }
}

/**
 * The stretches of sound an audio clip draws from its beat `from` to `to`,
 * `perBeat` px a beat, each from the canvas's left at `from`: what it plays
 * of each source, as far as the source goes, backwards where it plays
 * backwards. Pure.
 */
export function soundStretches(
  clip: Item,
  sources: Pick<Sources, "source"> & Partial<Pick<Sources, "loopOf">>,
  [from, to]: readonly [number, number],
  perBeat: number
): WaveformStretch[] {
  const loop = sources.loopOf ? sources.loopOf(clip) : clip.loop;
  return playedIn(clip, loop).flatMap((played) => {
    const sound = sources.source(played.source);
    const low = Math.max(from, played.at);
    const high = Math.min(to, played.at + played.length);
    if (sound?.kind !== "audio" || high <= low) {
      return [];
    }
    const end = played.at + played.length;
    // The source's beats the stretch plays, low to high.
    const start = played.reversed
      ? played.offset + end - high
      : played.offset + low - played.at;
    const stop = start + high - low;
    const first = Math.max(0, start);
    const last = Math.min(lengthOf(sound), stop);
    if (last <= first) {
      return [];
    }
    // Where it is drawn, once the source's ends cut it.
    const left = played.reversed ? low + (stop - last) : low + (first - start);
    return [
      {
        channels: sound.channels ?? [],
        ...(sound.kept ? { leaves: sound.kept.leaves } : {}),
        from: secondsOf(sound, first),
        left: (left - from) * perBeat,
        rate: sound.rate,
        reversed: played.reversed,
        to: secondsOf(sound, last),
        width: (last - first) * perBeat,
      },
    ];
  });
}

/** How far a clip's size may be from the one it was drawn at and still be the same, in px. */
const SAME_SIZE = 0.1;
/** How far past each side of the view a clip is drawn, in widths of the view: a scroll finds it there, and a zoom out. */
const AHEAD = 0.25;
/** How long the clips a zoom or a scroll moved are drawn for in a frame, in ms. The others wait for the next, stretched with their clip meanwhile. */
const ROOM_MS = 1;

/** A stretch of the page across, in px. */
type Span = Pick<DOMRect, "left" | "right" | "width">;

/**
 * How far a clip drawn over `part` of it, in shares of its width, goes past
 * what `view` shows of it, in px, on the side it goes the least: under 0, some
 * of what shows is blank. An end of the clip has nothing past it. Pure.
 */
export function drawnPast(
  [from, to]: readonly [number, number],
  clip: Span,
  view: Pick<Span, "left" | "right">
) {
  const left =
    from <= 0
      ? Number.POSITIVE_INFINITY
      : Math.max(clip.left, view.left) - (clip.left + from * clip.width);
  const right =
    to >= 1
      ? Number.POSITIVE_INFINITY
      : clip.left + to * clip.width - Math.min(clip.right, view.right);
  return Math.min(left, right);
}

/** The fewest pitches a clip's notes are spread over, so three notes are not three thick bars. */
const LEAST_PITCHES = 12;

/** A note as a bar on a canvas, in CSS px from its left and top, and how hard it plays. */
export interface NoteBar {
  height: number;
  left: number;
  top: number;
  velocity: number;
  width: number;
}

/**
 * A MIDI clip's notes as bars from its beat `from` to `to`, `perBeat` px a
 * beat, in a canvas `height` px tall: its lowest pitch at the bottom, its
 * highest at the top, over an octave at least, centred. Pure.
 */
export function noteBars(
  notes: readonly NoteShown[],
  [from, to]: readonly [number, number],
  perBeat: number,
  height: number
): NoteBar[] {
  if (notes.length === 0) {
    return [];
  }
  const pitches = notes.map((note) => note.pitch);
  const low = Math.min(...pitches);
  const high = Math.max(...pitches);
  const count = Math.max(high - low + 1, LEAST_PITCHES);
  const row = height / count;
  // The notes centred in the pitches the clip spreads over.
  const base = low - Math.floor((count - (high - low + 1)) / 2);
  return notes.flatMap((note) => {
    const start = Math.max(note.at, from);
    const stop = Math.min(note.at + note.length, to);
    if (stop <= start) {
      return [];
    }
    return [
      {
        height: Math.max(1, row - 1),
        left: (start - from) * perBeat,
        top: (count - 1 - (note.pitch - base)) * row,
        velocity: note.velocity,
        width: Math.max(1, (stop - start) * perBeat - 1),
      },
    ];
  });
}

/** Draws note bars on a 2D canvas in its text colour, or `color` read already, a softer one quieter. */
export function drawNotes(
  canvas: HTMLCanvasElement,
  bars: readonly NoteBar[],
  color?: string
) {
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const ratio = window.devicePixelRatio || 1;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.scale(ratio, ratio);
  context.fillStyle = color ?? getComputedStyle(canvas).color;
  for (const bar of bars) {
    context.globalAlpha = 0.45 + 0.55 * bar.velocity;
    context.fillRect(bar.left, bar.top, bar.width, bar.height);
  }
  context.globalAlpha = 1;
}

/** What a clip is drawn from: its box, itself, its colour, the look, and what all of them follow. */
interface Drawing {
  box: DOMRect;
  clip: Item;
  color: string;
  look: WaveLook;
  version: number;
}

/** A clip as it was last drawn. */
interface Drawn extends Drawing {
  /** The part of it the canvas holds, in shares of its width. */
  part: readonly [number, number];
  /** How many clips were drawn before it. */
  turn: number;
}

/** A clip whose canvas shows it still, stretched or short of what comes into view. */
interface Waiting extends Pick<Drawn, "turn"> {
  /** Whether some of what is in view has nothing drawn. */
  blank: boolean;
  element: HTMLElement;
  next: Drawing;
  shown: DOMRect;
}

const sameSize = (
  a: Pick<DOMRect, "height" | "width">,
  b: Pick<DOMRect, "height" | "width">
) =>
  Math.abs(a.height - b.height) <= SAME_SIZE &&
  Math.abs(a.width - b.width) <= SAME_SIZE;

/** Whether two drawings differ by how wide the clip is alone, which a canvas stretched with it shows meanwhile. */
const sameContent = (a: Drawing, b: Drawing) =>
  a.clip === b.clip &&
  a.color === b.color &&
  a.look === b.look &&
  a.version === b.version &&
  Math.abs(a.box.height - b.box.height) <= SAME_SIZE;

/**
 * Draws what each clip plays in it, the same for every view: an empty
 * element of the clip's (`data-clip-content`, the clip's id), which the view
 * leaves alone, gets a canvas over the part of the clip in view, and in it an
 * audio clip's sound, by the waveform's painter in the view's look, or a MIDI
 * clip's notes as small bars, through the turns of its loop; another
 * (`data-clip-turns`) marks where each turn begins again. Drawn again a frame
 * after the clips, their sources, the look or the theme change. A zoom and a
 * scroll move the canvas with its clip, and draw it again as a frame has room
 * for it. Returns how to stop.
 */
export function bindClipContent(
  root: HTMLElement,
  models: {
    sequence: Sequence;
    sources: Sources;
    /** Anything else a clip's colour follows: its track's. */
    tracks?: {
      subscribe: (listener: (change: ModelChange) => void) => () => void;
    };
    view: Pick<View, "look" | "subscribe">;
  }
) {
  const { sequence, sources, tracks, view } = models;
  let painting = 0;
  let unwatchColor: (() => void) | undefined;
  const paintSoon = () => {
    cancelAnimationFrame(painting);
    painting = requestAnimationFrame(paint);
  };
  /** Counts what every clip is drawn again for: its colours, and the sounds and notes they play. */
  let version = 0;
  const paintAll = () => {
    version += 1;
    paintSoon();
  };
  const painter = createSharedWaveform(paintAll, {
    stretches: createSpectralStretches,
  });
  const drawn = new WeakMap<Element, Drawn>();
  /** How many clips were drawn. */
  let turn = 0;
  const watched = new WeakSet<Element>();
  // A zoom draws the clips itself, at the size they are then told to have.
  const sized =
    typeof ResizeObserver === "undefined"
      ? undefined
      : new ResizeObserver((entries) => {
          const resized = entries.some(({ contentRect, target }) => {
            const box = drawn.get(target)?.box;
            return !(box && sameSize(box, contentRect));
          });
          if (resized) {
            paintSoon();
          }
        });

  const canvasIn = (element: HTMLElement) => {
    const there = element.querySelector("canvas");
    if (there) {
      return there;
    }
    const canvas = document.createElement("canvas");
    canvas.className = CANVAS_CLASS;
    canvas.setAttribute("aria-hidden", "true");
    element.appendChild(canvas);
    return canvas;
  };

  /** Puts a canvas over the part of its clip from `left` to `right`, in px of the page, its pixels the screen's. It is placed in shares of the clip, which a zoom stretches with it. */
  const placeOver = (
    canvas: HTMLCanvasElement,
    box: DOMRect,
    [left, right]: readonly [number, number]
  ) => {
    const ratio = window.devicePixelRatio || 1;
    canvas.hidden = false;
    canvas.style.left = `${((left - box.left) / box.width) * 100}%`;
    canvas.style.width = `${((right - left) / box.width) * 100}%`;
    const width = Math.round((right - left) * ratio);
    const height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  };

  /** Draws what a clip plays over what `shown` holds of it, and a little past it. */
  const draw = (element: HTMLElement, next: Drawing, shown: DOMRect) => {
    const { box, clip, color, look } = next;
    const ahead = shown.width * AHEAD;
    const left = Math.max(box.left, shown.left - ahead);
    const right = Math.min(box.right, shown.right + ahead);
    const canvas = canvasIn(element);
    placeOver(canvas, box, [left, right]);
    const perBeat = box.width / clip.length;
    const beats = [
      (left - box.left) / perBeat,
      (right - box.left) / perBeat,
    ] as const;
    if (sources.kindOf(clip) === "midi") {
      const bars = noteBars(sources.notesOf(clip), beats, perBeat, box.height);
      drawNotes(canvas, bars, color);
    } else {
      painter.paint(
        canvas,
        soundStretches(clip, sources, beats, perBeat),
        look,
        color
      );
    }
    turn += 1;
    drawn.set(element, {
      ...next,
      part: [(left - box.left) / box.width, (right - box.left) / box.width],
      turn,
    });
  };

  /** Draws a clip whose content changed. One that only moved or was stretched is given back, to wait for its turn, unless what it shows holds still. */
  const drawChanged = (
    element: HTMLElement,
    next: Drawing,
    shown: DOMRect
  ): Waiting | undefined => {
    const held = drawn.get(element);
    if (!(held && sameContent(held, next))) {
      draw(element, next, shown);
      return;
    }
    const past = drawnPast(held.part, next.box, shown);
    return sameSize(held.box, next.box) && past >= (shown.width * AHEAD) / 2
      ? undefined
      : { blank: past < 0, element, next, shown, turn: held.turn };
  };

  /** Whether the view moved since the last frame, and whether that frame left its clips to this one. */
  let moved = false;
  let deferred = false;
  /** Draws the clips that wait, those with a blank in view first, then those drawn the longest ago, as many as the frame has room for. The frame a zoom moved them in has the timeline to lay out: they are drawn in the next, unless one shows a blank. */
  const drawWaiting = (waiting: Waiting[]) => {
    deferred =
      moved &&
      !deferred &&
      waiting.length > 0 &&
      !waiting.some((each) => each.blank);
    moved = false;
    if (deferred) {
      paintSoon();
      return;
    }
    waiting.sort(
      (a, b) => Number(b.blank) - Number(a.blank) || a.turn - b.turn
    );
    const end = performance.now() + ROOM_MS;
    for (const [index, { element, next, shown }] of waiting.entries()) {
      if (index > 0 && performance.now() > end) {
        paintSoon();
        return;
      }
      draw(element, next, shown);
    }
  };

  /** Marks each looped clip's turns, all of them, in view or not: a mark is a share of its clip's width. */
  const markLoops = (clips: ReadonlyMap<string, Item>) => {
    for (const element of root.querySelectorAll<HTMLElement>(TURNS)) {
      const clip = clips.get(element.getAttribute("data-clip-turns") ?? "");
      markTurns(
        element,
        clip
          ? loopTurns(clip, sources.loopOf(clip)).map((at) => at / clip.length)
          : []
      );
    }
  };

  function paint() {
    const scroller =
      root.querySelector('[data-slot="timeline-viewport"]') ?? root;
    const clips = new Map(sequence.get().map((item) => [item.id, item]));
    // Every box and colour read before anything is written: a read after a write lays the page out again, once a clip.
    const shown = scroller.getBoundingClientRect();
    const read = [...root.querySelectorAll<HTMLElement>(CONTENT)].map(
      (element) => ({
        box: element.getBoundingClientRect(),
        clip: clips.get(element.getAttribute("data-clip-content") ?? ""),
        color: getComputedStyle(element).color,
        element,
      })
    );
    // Watched from the first paint, where the colours are read anyway: read at bind, while the page mounts, the colour styles it once more.
    unwatchColor ??= watchColor(root, paintAll);
    markLoops(clips);
    const look = view.look();
    const waiting = read.flatMap(({ box, clip, color, element }) => {
      if (!watched.has(element)) {
        watched.add(element);
        sized?.observe(element);
      }
      if (!(clip && sources.kindOf(clip)) || box.height < 4) {
        canvasIn(element).hidden = true;
        drawn.delete(element);
        return [];
      }
      if (box.right - shown.left < 1 || shown.right - box.left < 1) {
        return [];
      }
      return (
        drawChanged(element, { box, clip, color, look, version }, shown) ?? []
      );
    });
    drawWaiting(waiting);
  }

  const stops = [
    sequence.subscribe(paintSoon),
    sources.subscribe(paintAll),
    // A sound gone, or kept in a file in place of its samples, has its wave let go.
    sources.subscribe((change) => {
      if (change.type === "commit") {
        painter.keepOnly(
          new Set(
            sources
              .get()
              .flatMap((each) =>
                each.kind === "audio"
                  ? (each.kept?.leaves ?? each.channels ?? [])
                  : []
              )
          )
        );
      }
    }),
    view.subscribe(() => {
      moved = true;
      paintSoon();
    }),
    tracks?.subscribe(paintSoon),
    watchRows(root, paintSoon),
  ];
  root.addEventListener("scroll", paintSoon, { capture: true, passive: true });
  paintSoon();
  return () => {
    cancelAnimationFrame(painting);
    root.removeEventListener("scroll", paintSoon, { capture: true });
    sized?.disconnect();
    unwatchColor?.();
    painter.destroy();
    for (const stop of stops) {
      stop?.();
    }
  };
}