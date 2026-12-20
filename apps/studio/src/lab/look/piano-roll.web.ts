import { createParts } from "@ui-sdk/web";
import {
  keyCalls,
  type PianoRollApi,
  type PianoRollState,
  pianoRoll,
  scaleMarks,
} from "@/components/audio-ui/piano-roll/core";
import { cn } from "@/lib/utils";

/*
 * What the piano roll wears in this framework: the same classes as `react.tsx`
 * gives its parts. The page edits them here, in its own file.
 */
const NOTE_HANDLE =
  "transition-colors hover:bg-foreground/30 motion-reduce:transition-none absolute inset-y-0 w-[min(0.375rem,25%)] cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0";
const STRETCH_HANDLE =
  "rounded-[min(var(--radius-sm),2px)] opacity-70 transition-opacity hover:opacity-100 motion-reduce:transition-none z-10 w-2 cursor-ew-resize bg-primary data-[edge=end]:translate-x-1/2 data-[edge=start]:-translate-x-1/2";
const SIZED = (name: string) => ({
  [`${name}:where(:not([data-size]),[data-size=default])`]:
    "min-h-[calc(var(--piano-roll-rows)*var(--piano-roll-row-height,0.75rem))]",
  [`${name}[data-size=lg]`]: "min-h-[calc(var(--piano-roll-rows)*1rem)]",
  [`${name}[data-size=sm]`]: "min-h-[calc(var(--piano-roll-rows)*0.5rem)]",
});

/**
 * How each part of the piano roll is drawn, by its `data-slot`. A part's look
 * follows its attributes, never the props: the React roll applies these
 * classes, and `registry:build` writes them as plain CSS on the parts for
 * every other framework, where the parts are composed as here and laid out by
 * their author. The keys and the grid carry `data-size`, a row of the
 * default size `--piano-roll-row-height` tall, 0.75rem unless set; a key's
 * label, `data-octave` on a C, which names its octave.
 */
export const pianoRollParts = Object.freeze({
  "piano-roll":
    "rounded-xl border bg-background group/piano-roll flex min-h-0 w-full min-w-0 flex-col overflow-hidden [--piano-roll-keys-width:3.5rem] data-disabled:opacity-50",
  "piano-roll-keys": "bg-background flex-1 touch-none select-none",
  ...SIZED("piano-roll-keys"),
  "piano-roll-keys piano-key":
    "border-border/60 border-b bg-background text-muted-foreground transition-colors duration-100 ease-out last:border-b-0 hover:bg-muted focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none data-[color=black]:bg-foreground/85 data-[color=black]:text-background data-[color=black]:not-data-[selected]:hover:bg-foreground/70 data-[selected]:data-[color]:bg-primary data-[selected]:data-[color]:text-primary-foreground inset-x-0 flex cursor-pointer items-center justify-end pe-1.5 text-[10px] outline-none",
  // Only C names its row, where octaves are counted from; folded, every row does.
  "piano-roll-keys piano-label": "hidden group-data-folded/piano-roll:inline",
  "piano-roll-keys piano-label[data-octave]": "inline",
  "piano-roll-grid":
    "focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 flex-1 touch-none select-none outline-none data-[mode=draw]:cursor-cell",
  ...SIZED("piano-roll-grid"),
  "piano-roll-row":
    "last:border-b-0! data-[color=black]:bg-foreground/13 data-folded:border-t data-folded:border-foreground/25 data-octave:border-b data-octave:border-foreground/25 data-selected:bg-primary/10 data-out-of-scale:bg-foreground/13 data-in-scale:data-[color=black]:bg-transparent data-scale-root:bg-linear-to-r data-scale-root:from-primary/8 data-scale-root:to-primary/8 data-scale-root:shadow-[inset_3px_0_0_var(--primary)] data-in-scale:data-scale-root:border-t data-in-scale:data-scale-root:border-primary/60",
  "piano-roll-note":
    "rounded-[min(var(--radius-sm),3px)] transition-[border-color,background-color] duration-100 ease-out focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:pointer-events-none motion-reduce:transition-none cursor-grab touch-none select-none border border-primary bg-[color-mix(in_oklab,var(--primary)_calc(30%_+_var(--piano-roll-velocity)_*_60%),transparent)] opacity-[calc(0.4+var(--piano-roll-chance)*0.6)] outline-none active:cursor-grabbing data-muted:border-muted-foreground data-muted:bg-muted data-[selected]:border-foreground data-[selected]:bg-primary data-[selected]:ring-1 data-[selected]:ring-foreground data-muted:data-[selected]:bg-muted-foreground/40",
  "piano-roll-note-start": NOTE_HANDLE,
  "piano-roll-note-end": NOTE_HANDLE,
  "piano-roll-marquee": "border border-primary bg-primary/15 z-10",
  "piano-roll-selection-span": "bg-primary/10",
  "piano-roll-velocity-resize-handle":
    "absolute inset-x-0 -top-1 z-10 h-2 cursor-ns-resize outline-none transition-colors hover:bg-primary/30 focus-within:bg-ring/50 data-resizing:bg-primary/30",
  "piano-roll-velocity-scale":
    "relative my-1.5 flex-1 text-[10px] text-muted-foreground tabular-nums leading-none",
  "piano-roll-velocity-scale-mark":
    "absolute end-1.5 flex translate-y-1/2 items-center gap-1",
  "piano-roll-velocity-scale-tick": "h-px w-1 bg-muted-foreground",
  "piano-roll-velocity-lane":
    "bg-background touch-none select-none data-[mode=draw]:cursor-crosshair",
  "piano-roll-velocity":
    "rounded-t-[min(var(--radius-sm),2px)] bg-primary opacity-60 transition-opacity duration-150 ease-out hover:opacity-100 has-focus-visible:opacity-100 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 data-[selected]:opacity-100 group-data-has-selection/piano-roll:not-data-selected:opacity-25 data-muted:bg-muted-foreground motion-reduce:transition-none w-1.5 cursor-ns-resize after:absolute after:-inset-x-1 after:inset-y-0 group-data-[mode=draw]/piano-roll:cursor-crosshair",
  "piano-roll-stretch-start": STRETCH_HANDLE,
  "piano-roll-stretch-end": STRETCH_HANDLE,
});

/** The room a row takes, as the React roll's default size gives it. */
const ROW_ROOM =
  "min-h-[calc(var(--piano-roll-rows)*var(--piano-roll-row-height,0.75rem))]";
/** The width of the keys' column, in the React roll's strip. */
const KEYS_COLUMN =
  "sticky left-0 z-20 flex w-(--piano-roll-keys-width) shrink-0 flex-col border-e bg-background";

/** An element of the anatomy: its tag, the classes of its part. */
function piece(tag: string, classes: string, slot?: string) {
  const element = document.createElement(tag);
  element.setAttribute("class", classes);
  if (slot) {
    element.setAttribute("data-slot", slot);
  }
  return element;
}

/** What scrolls the rows both ways, without scrollbars, the velocity strip under them staying in view. */
const SCROLLER =
  "relative flex min-h-0 flex-1 flex-col overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden";

/** Lines every `step` units across a lane, firmer every `accent`, sized from the lane's own unit so they follow the zoom, as the React roll draws them. */
function gridLines(
  grid: HTMLElement,
  { accent, step }: { accent?: number; step: number }
) {
  const line = (color: string) =>
    `repeating-linear-gradient(to right, ${color} 0 1px, transparent 1px 100%)`;
  const share = (units: number) => `calc(var(--timeline-unit) * ${units}) 100%`;
  const layers = [
    accent
      ? {
          color: "color-mix(in oklab, var(--foreground) 16%, transparent)",
          units: accent,
        }
      : null,
    {
      color: "color-mix(in oklab, var(--border) 70%, transparent)",
      units: step,
    },
  ].filter((layer) => layer !== null);
  grid.style.backgroundImage = layers
    .map((layer) => line(layer.color))
    .join(", ");
  grid.style.backgroundSize = layers
    .map((layer) => share(layer.units))
    .join(", ");
}

/** Draws the lines `grid-lines` asks for, as JSON, on the grid and the velocity lane: drawn again when it changes. */
function drawLines(el: HTMLElement) {
  const asked = el.getAttribute("grid-lines");
  const lines = asked ? JSON.parse(asked) : undefined;
  if (!lines) {
    return;
  }
  for (const lane of el.querySelectorAll<HTMLElement>(
    "audio-ui-piano-roll-grid, audio-ui-piano-roll-velocity-lane"
  )) {
    gridLines(lane, lines);
  }
}

/** A key of the keys beside the rows, its label named by its pitch: only C's shown, every row's while the roll is folded. */
function keyOf(pitch: number) {
  const key = document.createElement("audio-ui-piano-key");
  key.setAttribute("pitch", String(pitch));
  const button = piece("button", pianoRollParts["piano-roll-keys piano-key"]);
  const octave = pitch % 12 === 0;
  const label = piece(
    "audio-ui-piano-label",
    octave
      ? pianoRollParts["piano-roll-keys piano-label[data-octave]"]
      : pianoRollParts["piano-roll-keys piano-label"]
  );
  if (octave) {
    label.setAttribute("data-octave", "");
  }
  button.append(label);
  key.append(button);
  return key;
}

/** The keys beside the rows, one for each of the rows' `pitches` and in their order, as the React roll's: folded, only the rows shown keep a key. The keys kept stay where they are, so one with the focus keeps it. */
function drawKeys(side: Element, pitches: readonly number[]) {
  const listed = JSON.stringify(pitches);
  if (side.getAttribute("pitches") === listed) {
    return;
  }
  side.setAttribute("pitches", listed);
  const wanted = new Set(pitches);
  const kept = new Map<number, Element>();
  for (const key of [...side.children]) {
    const pitch = Number(key.getAttribute("pitch"));
    if (wanted.has(pitch)) {
      kept.set(pitch, key);
    } else {
      key.remove();
    }
  }
  let at = side.firstElementChild;
  for (const pitch of pitches) {
    if (at && Number(at.getAttribute("pitch")) === pitch) {
      at = at.nextElementSibling;
    } else {
      side.insertBefore(kept.get(pitch) ?? keyOf(pitch), at);
    }
  }
}

/** A strip of the roll: a column as wide as the keys, then the lanes. */
function strip(classes: string, lead: Node[], lanes: Node[]) {
  const column = piece("div", KEYS_COLUMN);
  column.append(...lead);
  const beside = piece("div", "flex flex-1 flex-col");
  beside.append(...lanes);
  const made = piece("div", classes, "piano-roll-strip");
  made.append(column, beside);
  return made;
}

/** What a key of the piano beside the grid reports: its pitch as `value`. */
interface KeyEvent {
  event?: Event;
  reason: string;
  source?: string;
  value: number;
  velocity?: number;
}

/**
 * The anatomy of the React roll, for a roll written with none: the keys down
 * the left edge of a strip, a key for each row and named by its pitch, and the
 * grid beside them with its rows, its selection, its notes with an edge each
 * and its marquee. `grid-lines` gives the grid its lines, as JSON: the step
 * between lines and, firmer, the step of a bar, in the timeline's units;
 * `velocity` and `chance` show their lanes under it, stuck to the bottom. With
 * `viewport`, it sits in an `audio-ui-timeline` and scrolls in its viewport,
 * which zooms it, as the React roll does: its children with `slot="top"` go
 * in a strip over the grid, stuck to the top, such as a lane with a region,
 * and those with `slot="grid"` on the grid, such as a playhead.
 */
function compose(
  el: HTMLElement,
  pitches: readonly number[],
  calls: ReturnType<typeof keyCalls>
) {
  if (el.querySelector('[data-slot="piano-roll-grid"]')) {
    return;
  }
  const slotted = (name: string) => [
    ...el.querySelectorAll<HTMLElement>(`:scope > [slot="${name}"]`),
  ];
  const top = slotted("top");
  const onGrid = slotted("grid");
  const side = document.createElement("audio-ui-piano");
  side.setAttribute("bare", "");
  side.setAttribute("aria-label", "Keys");
  side.setAttribute("layout", "even");
  side.setAttribute("orientation", "vertical");
  drawKeys(side, pitches);
  // The keys play through the roll, as in React and Vue: it sounds them, and Shift takes a row's notes.
  side.addEventListener("noteon", (event) => {
    const { value, ...details } = (event as CustomEvent<KeyEvent>).detail;
    calls.keyOn(value, { ...details, cancel: () => event.preventDefault() });
  });
  side.addEventListener("noteoff", (event) => {
    const { value, ...details } = (event as CustomEvent<KeyEvent>).detail;
    calls.keyOff(value, details);
  });
  const keys = piece(
    "audio-ui-piano-roll-keys",
    cn(pianoRollParts["piano-roll-keys"], ROW_ROOM),
    "piano-roll-keys"
  );
  keys.append(side);
  const notes = piece("audio-ui-piano-roll-notes", "", "piano-roll-notes");
  notes.setAttribute("handles", "");
  const grid = piece(
    "audio-ui-piano-roll-grid",
    cn(pianoRollParts["piano-roll-grid"], ROW_ROOM),
    "piano-roll-grid"
  );
  grid.setAttribute("aria-label", "Notes");
  grid.append(
    piece("audio-ui-piano-roll-rows", "", "piano-roll-rows"),
    piece(
      "audio-ui-piano-roll-selection-span",
      pianoRollParts["piano-roll-selection-span"],
      "piano-roll-selection-span"
    ),
    notes,
    piece(
      "audio-ui-piano-roll-marquee",
      pianoRollParts["piano-roll-marquee"],
      "piano-roll-marquee"
    ),
    ...onGrid
  );
  const strips = [
    ...(top.length > 0
      ? [strip("sticky top-0 z-30 flex min-w-full", [], top)]
      : []),
    strip("flex min-w-full flex-1", [keys], [grid]),
  ];
  if (el.hasAttribute("viewport")) {
    // As wide as the lanes, so the sticky keys stay put however far it scrolls.
    const wide = piece(
      "div",
      "flex min-h-full w-max min-w-full shrink-0 grow flex-col"
    );
    wide.append(...strips);
    const viewport = piece("audio-ui-timeline-viewport", SCROLLER);
    viewport.append(wide);
    el.append(viewport);
  } else {
    // The rows scroll here, so the velocity strip under them stays in view.
    const scroller = piece("div", SCROLLER, "piano-roll-scroller");
    scroller.append(...strips);
    el.append(scroller);
  }
  drawLanes(el);
  drawLines(el);
}

/** The lanes under the grid, in the order they are drawn: the roll's attribute of the same name shows each. */
const LEVELS = ["velocity", "chance"] as const;
/** The lanes under the grid, stuck to the bottom of the viewport as the rows scroll: a strip for each. */
const LANES = "sticky bottom-0 z-30 mt-auto flex min-w-full flex-col";

/**
 * Shows the lanes the roll's `velocity` and `chance` ask for, under the grid,
 * the velocities first: a lane still asked for stays as it is, one no longer
 * asked for goes.
 */
function drawLanes(el: HTMLElement) {
  const into = el
    .querySelector('[data-slot="piano-roll-grid"]')
    ?.closest('[data-slot="piano-roll-strip"]')?.parentElement;
  if (!into) {
    return;
  }
  const wanted: readonly string[] = LEVELS.filter((level) =>
    el.hasAttribute(level)
  );
  let lanes = into.querySelector<HTMLElement>(
    ':scope > [data-slot="piano-roll-lanes"]'
  );
  if (wanted.length === 0) {
    lanes?.remove();
    return;
  }
  if (!lanes) {
    lanes = piece("div", LANES, "piano-roll-lanes");
    into.append(lanes);
  }
  const levelOf = (each: Element) =>
    each
      .querySelector("audio-ui-piano-roll-velocity-lane")
      ?.getAttribute("level") ?? "";
  for (const each of [...lanes.children]) {
    if (!wanted.includes(levelOf(each))) {
      each.remove();
    }
  }
  for (const [index, level] of LEVELS.filter((each) =>
    wanted.includes(each)
  ).entries()) {
    if (![...lanes.children].some((each) => levelOf(each) === level)) {
      lanes.insertBefore(laneStrip(level), lanes.children[index] ?? null);
    }
  }
}

/** The strip of a lane under the grid, the velocities' or the chances': its scale beside it, and the lane, which draws its own handle and a bar for each note. */
function laneStrip(level: (typeof LEVELS)[number]) {
  const lane = piece(
    "audio-ui-piano-roll-velocity-lane",
    pianoRollParts["piano-roll-velocity-lane"],
    "piano-roll-velocity-lane"
  );
  lane.setAttribute("level", level);
  return strip("flex min-w-full border-t", [velocityScale(level)], [lane]);
}

/** The scale beside a lane: it labels more values as the lane grows taller, velocities from 1 to 127 or chances in percent, and is drawn again when the lane is resized. */
function velocityScale(level: (typeof LEVELS)[number]) {
  const scale = piece(
    "div",
    pianoRollParts["piano-roll-velocity-scale"],
    "piano-roll-velocity-scale"
  );
  scale.setAttribute("aria-hidden", "true");
  let frame = 0;
  const draw = (height: number) => {
    scale.replaceChildren(
      ...scaleMarks(level, height).map((mark) => {
        const label = piece(
          "span",
          pianoRollParts["piano-roll-velocity-scale-mark"]
        );
        label.style.bottom = `${mark.at}%`;
        label.append(
          mark.label,
          piece("span", pianoRollParts["piano-roll-velocity-scale-tick"])
        );
        return label;
      })
    );
  };
  draw(0);
  // Measured on the next frame, outside the layout pass that resized it.
  new ResizeObserver(([entry]) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => draw(entry?.contentRect.height ?? 0));
  }).observe(scale);
  return scale;
}

/** Makes, or takes away, the children of `parent` named `tag` so there is one for each key, in the order they came. */
function syncChildren(
  parent: Element,
  tag: string,
  keys: readonly string[],
  make: (key: string) => Element
) {
  const wanted = new Set(keys);
  const present = new Map<string, Element>();
  for (const child of [...parent.children]) {
    if (child.localName !== tag || !child.hasAttribute("data-generated")) {
      continue;
    }
    const key = child.getAttribute("data-key") ?? "";
    if (wanted.has(key)) {
      present.set(key, child);
    } else {
      child.remove();
    }
  }
  for (const key of keys) {
    if (!present.has(key)) {
      const element = make(key);
      element.setAttribute("data-generated", "");
      element.setAttribute("data-key", key);
      parent.appendChild(element);
    }
  }
}

/**
 * A part that belongs to a note or a row, with the attribute that names it.
 * It is made with the `data-slot` it gets: `data-slot` is a prop of every
 * part (`nameSlots`), so the element observes it, and the kernel writing it
 * first re-renders every part from inside the last: a roll's notes and rows
 * would run past the call stack.
 */
function part(tag: string, attribute: string, key: string, extra = {}) {
  const element = document.createElement(tag);
  const slot = tag.slice("audio-ui-".length);
  element.setAttribute("data-slot", slot);
  const classes = pianoRollParts[slot as keyof typeof pianoRollParts];
  if (classes) {
    element.setAttribute("class", classes);
  }
  element.setAttribute(attribute, key);
  for (const [name, value] of Object.entries(extra)) {
    element.setAttribute(name, String(value));
  }
  return element;
}

/** What the roll's own containers hold, one for each note or pitch. */
function drawParts(
  el: HTMLElement,
  instance: {
    api: Pick<PianoRollApi, "controller">;
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) {
  el.setAttribute(
    "class",
    cn(pianoRollParts["piano-roll"], el.getAttribute("class"))
  );
  queueMicrotask(() => {
    compose(
      el,
      (instance.get() as PianoRollState).view.rows.pitches,
      keyCalls(instance.api.controller)
    );
    paint();
  });
  const paint = () => {
    const { view } = instance.get() as PianoRollState;
    // The notes keep the order they came in: a note moved past another keeps its place in the DOM, which keeps a drag going.
    for (const notes of el.querySelectorAll("audio-ui-piano-roll-notes")) {
      syncChildren(
        notes,
        "audio-ui-piano-roll-note",
        view.notes.map((note) => String(note.id)),
        (key) => {
          const note = part("audio-ui-piano-roll-note", "note", key);
          if (notes.hasAttribute("handles")) {
            for (const edge of ["start", "end"]) {
              note.appendChild(
                part(`audio-ui-piano-roll-note-${edge}`, "note", key)
              );
            }
          }
          return note;
        }
      );
    }
    // The keys follow the rows: folded, only theirs.
    const side = el.querySelector(
      '[data-slot="piano-roll-keys"] > audio-ui-piano'
    );
    if (side) {
      drawKeys(side, view.rows.pitches);
      // The pitches sounding lit on their keys, as in React and Vue.
      const lit = JSON.stringify([...view.active]);
      if (side.getAttribute("active-notes") !== lit) {
        side.setAttribute("active-notes", lit);
      }
    }
    for (const rows of el.querySelectorAll("audio-ui-piano-roll-rows")) {
      syncChildren(
        rows,
        "audio-ui-piano-roll-row",
        view.rows.pitches.map(String),
        (key) => part("audio-ui-piano-roll-row", "pitch", key)
      );
    }
    for (const lane of el.querySelectorAll(
      "audio-ui-piano-roll-velocity-lane"
    )) {
      const level = lane.getAttribute("level") ?? "velocity";
      if (!lane.querySelector("audio-ui-piano-roll-velocity-resize-handle")) {
        const handle = part(
          "audio-ui-piano-roll-velocity-resize-handle",
          "level",
          level
        );
        handle.setAttribute("role", "button");
        handle.setAttribute("tabindex", "0");
        handle.setAttribute(
          "aria-label",
          `Resize ${level === "chance" ? "chance" : "velocity"} lane`
        );
        lane.prepend(handle);
      }
      syncChildren(
        lane,
        "audio-ui-piano-roll-velocity",
        view.notes.map((note) => String(note.id)),
        (key) => {
          const bar = part("audio-ui-piano-roll-velocity", "note", key, {
            level,
          });
          const holder = part(
            "audio-ui-piano-roll-velocity-input",
            "note",
            key,
            { level }
          );
          const input = document.createElement("input");
          input.setAttribute("aria-label", `Note ${key}`);
          for (const type of ["input", "change"]) {
            input.addEventListener(type, (event) => event.stopPropagation());
          }
          holder.appendChild(input);
          bar.appendChild(holder);
          return bar;
        }
      );
    }
  };
  paint();
  queueMicrotask(paint);
  // A container written later is drawn into too.
  const observer = new MutationObserver(paint);
  observer.observe(el, { childList: true, subtree: true });
  // Lanes and lines asked for anew, such as a grid that follows the zoom, are drawn again.
  const lines = new MutationObserver(() => {
    drawLanes(el);
    drawLines(el);
  });
  lines.observe(el, { attributeFilter: ["grid-lines", ...LEVELS] });
  const unsubscribe = instance.subscribe(paint);
  return () => {
    observer.disconnect();
    lines.disconnect();
    unsubscribe();
  };
}

/** An attribute that is not JSON, such as a list written as text, is left unset instead of throwing while the element upgrades. */
const jsonAttribute = (value: string | null) => {
  try {
    return value ? JSON.parse(value) : undefined;
  } catch {
    // Not JSON: the option stays unset.
  }
};

const numberAttribute = (value: string | null) =>
  value === null ? undefined : Number(value);

/** `folded` is on, off, or `"scale"`. */
const foldedAttribute = (value: string | null) => {
  if (value === null || value === "false") {
    return;
  }
  return value === "scale" ? "scale" : true;
};

/**
 * The whole web adapter of the piano roll: a tag for each part. The notes, the
 * rows and the velocity bars are made for you, one for each note or pitch.
 */
export const parts = createParts(pianoRoll, {
  grid: { display: "block", tag: "audio-ui-piano-roll-grid" },
  keys: { display: "block", tag: "audio-ui-piano-roll-keys" },
  marquee: { display: "block", tag: "audio-ui-piano-roll-marquee" },
  note: { display: "block", tag: "audio-ui-piano-roll-note" },
  "note-end": { display: "block", tag: "audio-ui-piano-roll-note-end" },
  "note-start": { display: "block", tag: "audio-ui-piano-roll-note-start" },
  notes: {
    display: "contents",
    tag: "audio-ui-piano-roll-notes",
  },
  root: {
    display: "block",
    events: {
      onLanesChange: "laneschange",
      onNoteOff: "noteoff",
      onNoteOn: "noteon",
      onSelectionChange: "selectionchange",
      onValueChange: "input",
      onValueCommit: "change",
    },
    kinds: {
      activePitches: jsonAttribute,
      defaultSelection: jsonAttribute,
      defaultValue: jsonAttribute,
      folded: foldedAttribute,
      scale: jsonAttribute,
      selection: jsonAttribute,
      snapPoints: jsonAttribute,
      value: jsonAttribute,
      zoom: numberAttribute,
    },
    // A live position, the label of a note and the id of a new one are set as properties.
    properties: ["createNoteId", "getNoteLabel", "source"],
    render: drawParts,
    tag: "audio-ui-piano-roll",
  },
  row: { display: "block", tag: "audio-ui-piano-roll-row" },
  rows: {
    display: "contents",
    tag: "audio-ui-piano-roll-rows",
  },
  "selection-span": {
    display: "block",
    tag: "audio-ui-piano-roll-selection-span",
  },
  "stretch-end": { display: "block", tag: "audio-ui-piano-roll-stretch-end" },
  "stretch-start": {
    display: "block",
    tag: "audio-ui-piano-roll-stretch-start",
  },
  velocity: { display: "block", tag: "audio-ui-piano-roll-velocity" },
  "velocity-input": {
    display: "contents",
    properties: ["getAriaValueText"],
    tag: "audio-ui-piano-roll-velocity-input",
    target: (el) => el.querySelector("input"),
  },
  "velocity-lane": {
    display: "block",
    tag: "audio-ui-piano-roll-velocity-lane",
  },
  "velocity-resize-handle": {
    display: "block",
    tag: "audio-ui-piano-roll-velocity-resize-handle",
  },
});
