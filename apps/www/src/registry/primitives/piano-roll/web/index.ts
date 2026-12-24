import { createParts } from "@ui-sdk/web";
import {
  barKey,
  keyCalls,
  type NoteLevel,
  type PianoRollApi,
  type PianoRollState,
  pianoRoll,
} from "@/primitives/piano-roll";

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
  element.setAttribute("data-slot", tag.slice("audio-ui-".length));
  element.setAttribute(attribute, key);
  for (const [name, value] of Object.entries(extra)) {
    element.setAttribute(name, String(value));
  }
  return element;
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
 * An `audio-ui-piano` in the roll's Keys plays through the roll, as the
 * React and Vue keys do: the roll sounds its keys, Shift on one takes its
 * row's notes, and its keys follow the rows and light the pitches sounding.
 */
function wireKeys(piano: Element, calls: ReturnType<typeof keyCalls>) {
  piano.addEventListener("noteon", (event) => {
    const { value, ...details } = (event as CustomEvent<KeyEvent>).detail;
    calls.keyOn(value, { ...details, cancel: () => event.preventDefault() });
  });
  piano.addEventListener("noteoff", (event) => {
    const { value, ...details } = (event as CustomEvent<KeyEvent>).detail;
    calls.keyOff(value, details);
  });
}

/** Sets `name` to `value` only when it changes, so a paint writes nothing it already wrote. */
function writeAttribute(element: Element, name: string, value: string) {
  if (element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
  }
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
  const calls = keyCalls(instance.api.controller);
  const wired = new WeakSet<Element>();
  const paint = () => {
    const { view } = instance.get() as PianoRollState;
    for (const piano of el.querySelectorAll(
      "audio-ui-piano-roll-keys audio-ui-piano"
    )) {
      if (!wired.has(piano)) {
        wired.add(piano);
        wireKeys(piano, calls);
      }
      writeAttribute(piano, "pitches", JSON.stringify(view.rows.pitches));
      writeAttribute(piano, "active-notes", JSON.stringify([...view.active]));
    }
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
      // Its top edge resizes the lane, by a drag or the arrow keys.
      if (!lane.querySelector("audio-ui-piano-roll-velocity-resize-handle")) {
        const handle = part(
          "audio-ui-piano-roll-velocity-resize-handle",
          "level",
          level,
          {
            "aria-label": `Resize ${level === "chance" ? "chance" : "velocity"} lane`,
            role: "button",
            tabindex: 0,
          }
        );
        lane.insertBefore(handle, lane.firstChild);
      }
      syncChildren(
        lane,
        "audio-ui-piano-roll-velocity",
        view.notes.map((note) => String(note.id)),
        (key) => {
          const value = barKey(level as NoteLevel, key);
          const bar = part("audio-ui-piano-roll-velocity", "note", key, {
            level,
            value,
          });
          const holder = part(
            "audio-ui-piano-roll-velocity-input",
            "note",
            key,
            { level, value }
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
  const unsubscribe = instance.subscribe(paint);
  return () => {
    observer.disconnect();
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
 * What a styled element draws on a piano roll as it connects, and how it takes it
 * off: the styled custom element (`audio-ui/piano-roll/element.ts`) sets it on
 * the piano roll's class, `Root.look`.
 */
type Look = (
  root: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  }
) => () => void;

/**
 * Wears the piano roll's look, if a styled element gave it one, once the modules
 * that import this one have run, and takes it off with `stop` when the
 * piano roll leaves.
 */
function wearLook(
  el: HTMLElement,
  instance: {
    get: () => object;
    subscribe: (listener: () => void) => () => void;
  },
  stop?: () => void
) {
  let off: (() => void) | undefined;
  let gone = false;
  queueMicrotask(() => {
    if (!gone) {
      off = (el.constructor as { look?: Look }).look?.(el, instance);
    }
    // A look that moved the element has seen it leave already.
    if (gone) {
      off?.();
    }
  });
  return () => {
    gone = true;
    stop?.();
    off?.();
  };
}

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
    display: "block",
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
    // A live position, a zoom or a selection held outside, the label of a note and the id of a new one are set as properties.
    properties: [
      "createNoteId",
      "getNoteLabel",
      "selectionSource",
      "source",
      "zoomSource",
    ],
    render: (el, instance) => wearLook(el, instance, drawParts(el, instance)),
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
