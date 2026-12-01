import { dress } from "@/components/audio-ui/dress";
import "@/components/audio-ui/piano/web";
import { pianoRollParts } from "@/components/audio-ui/piano-roll-parts";
import "@/components/audio-ui/piano-roll/web";
import { createPitchAxis } from "@/models/plane";
import type { Sequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** How many frames the roll waits for its rows before it gives up opening on its notes. */
const OPEN_FRAMES = 60;

/** The room the keys and the grid keep, a row each: what the React roll's size variants give them. */
const ROW_ROOM = {
  default: "min-h-[calc(var(--piano-roll-rows)*0.75rem)]",
};
/** The keys down the side are a vertical piano, its keys and labels worn as the React roll's. */
const KEY_CLASSES = {
  "piano-key": pianoRollParts["piano-roll-keys piano-key"],
  "piano-label": pianoRollParts["piano-roll-keys piano-label"],
  "piano-label[data-octave]":
    pianoRollParts["piano-roll-keys piano-label[data-octave]"],
};

/** Lines every beat across the grid, firmer every bar, as the React roll draws them from its timeline's unit. */
function gridLines(grid: HTMLElement, length: number, beat: number) {
  const line = (color: string) =>
    `repeating-linear-gradient(to right, ${color} 0 1px, transparent 1px 100%)`;
  const share = (units: number) => `${(units / length) * 100}% 100%`;
  grid.style.backgroundImage = [
    line("color-mix(in oklab, var(--foreground) 16%, transparent)"),
    line("color-mix(in oklab, var(--border) 70%, transparent)"),
  ].join(", ");
  grid.style.backgroundSize = [share(beat * BEATS_PER_BAR), share(beat)].join(
    ", "
  );
}
const PIANO_ROLL_SIZES = {
  "piano-roll-grid": ROW_ROOM,
  "piano-roll-keys": ROW_ROOM,
};

/** An element with its children. */
function tag(name: string, className = "", children: Element[] = []) {
  const element = document.createElement(name);
  element.className = className;
  element.append(...children);
  return element;
}

/**
 * The melody as `audio-ui-piano-roll`, composed as the React roll is: the
 * keys down the left edge of a strip, the grid beside them. Returns it, and
 * how to take it away.
 */
export function mountMelodyElements(into: Element, sequence: Sequence) {
  const { max = 127, min = 0 } = sequence.spec.range ?? {};
  const side = tag("audio-ui-piano");
  side.setAttribute("bare", "");
  side.setAttribute("layout", "even");
  side.setAttribute("orientation", "vertical");
  side.setAttribute("min-pitch", String(min));
  side.setAttribute("max-pitch", String(max));
  // A key for each row, named by its pitch: only a C says its octave.
  for (let pitch = max; pitch >= min; pitch -= 1) {
    const key = tag("audio-ui-piano-key");
    key.setAttribute("pitch", String(pitch));
    const label = tag("audio-ui-piano-label");
    if (pitch % 12 === 0) {
      label.setAttribute("data-octave", "");
    }
    key.append(tag("button", "", [label]));
    side.append(key);
  }
  const keys = tag("audio-ui-piano-roll-keys", "", [side]);
  keys.setAttribute("aria-label", "Keys");
  // The notes carry an edge on each side to resize them, as the React roll's do.
  const notes = tag("audio-ui-piano-roll-notes");
  notes.setAttribute("handles", "");
  const grid = tag("audio-ui-piano-roll-grid", "", [
    tag("audio-ui-piano-roll-rows"),
    tag("audio-ui-piano-roll-selection-span"),
    notes,
    tag("audio-ui-piano-roll-marquee"),
  ]);
  grid.setAttribute("aria-label", "Notes");
  gridLines(grid, sequence.spec.length, 1);
  // The frame draws the border and the corners, as in the React bench.
  const roll = tag("audio-ui-piano-roll", "rounded-none border-0", [
    tag("div", "flex min-w-full", [
      tag(
        "div",
        "sticky left-0 z-20 flex w-(--piano-roll-keys-width) shrink-0 flex-col border-e bg-background",
        [keys]
      ),
      tag("div", "flex flex-1 flex-col", [grid]),
    ]),
  ]);
  const frame = tag("div", "w-[32rem] h-52 overflow-y-auto rounded-lg border", [
    roll,
  ]);
  into.append(frame);
  const stops = [
    dress(roll, pianoRollParts, PIANO_ROLL_SIZES),
    dress(side, KEY_CLASSES),
  ];
  // Opens on the notes, as the React roll does.
  const rows = createPitchAxis({ max, min });
  // The rows are drawn a frame or two after the parts bind: wait until there is something to scroll.
  let waited = 0;
  let frameId = 0;
  const open = () => {
    if (frame.scrollHeight > frame.clientHeight) {
      frame.scrollTop = rows.scrollToShow(
        sequence.get().map((item) => Number(item.lane)),
        frame.clientHeight
      );
    } else if (waited < OPEN_FRAMES) {
      waited += 1;
      frameId = requestAnimationFrame(open);
    }
  };
  open();
  const unbind = bindSequence(roll, sequence);
  return {
    elements: { roll },
    remove: () => {
      unbind();
      cancelAnimationFrame(frameId);
      for (const stop of stops) {
        stop();
      }
      frame.remove();
    },
  };
}
