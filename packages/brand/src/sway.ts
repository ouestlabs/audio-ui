import type { Mark, PACE, sways } from "./audiojs/mark.js";

/**
 * What a page does, as its marks show it, as audio.js's do: `scrub`, held and
 * turned by the playhead's travel; `record` and `play`, turning at the pace
 * the sound goes; `work`, turning gently while an engine works. With none, a
 * mark rests and copies the pointer when it hovers.
 */
export type Sway = "play" | "record" | "scrub" | "work";

/** The strongest first: what a mark shows when several hold at once. */
const ORDER: readonly Sway[] = ["scrub", "record", "play", "work"];

/** audio.js's module, once a wordmark has loaded it (it draws on a canvas, so never on the server). */
interface Loaded {
  PACE: typeof PACE;
  sways: typeof sways;
}

let loaded: Loaded | undefined;
const marks = new Set<Mark>();
const held: Record<Sway, number> = { play: 0, record: 0, scrub: 0, work: 0 };

function shown() {
  return ORDER.find((sway) => held[sway] > 0) ?? "rest";
}

let showing: Sway | "rest" = "rest";
function show() {
  const next = shown();
  if (!loaded || next === showing) {
    return;
  }
  showing = next;
  for (const mark of marks) {
    mark.set(loaded.sways[next]);
  }
}

/** A live mark, which shows what the page does from now on. */
export function addMark(module: Loaded, mark: Mark) {
  loaded = module;
  marks.add(mark);
  showing = shown();
  mark.set(module.sways[showing]);
}

/** Shows `sway` on every mark until the function it returns is called, unless something stronger holds. */
export function holdSway(sway: Sway): () => void {
  held[sway] += 1;
  show();
  let released = false;
  return () => {
    if (released) {
      return;
    }
    released = true;
    held[sway] -= 1;
    show();
  };
}

/** Turns every mark as `seconds` of sound would: a playhead moved by hand. */
export function turnMarks(seconds: number) {
  if (!loaded) {
    return;
  }
  for (const mark of marks) {
    mark.turn(seconds * loaded.PACE);
  }
}
