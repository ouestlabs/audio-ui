import { describe, expect, it } from "bun:test";
import { createSequence } from "../sequence";
import { placesOf } from "../time";
import { createNoteEditor } from ".";
import { bindNoteRows } from "./rows";

const MELODY = {
  id: "melody",
  kind: "notes" as const,
  label: "Melody",
  length: 16,
  range: { max: 96, min: 36 },
  step: 0.25,
};

/** Gives an element the size a browser would lay it out at. */
const sized = (element: HTMLElement, size: Record<string, number>) => {
  for (const [key, value] of Object.entries(size)) {
    Object.defineProperty(element, key, { configurable: true, value });
  }
  return element;
};

describe("bindNoteRows", () => {
  it("opens on the notes above the lanes stuck under the rows", () => {
    const notes = createSequence(MELODY, {
      items: [{ id: "a", lane: "40", length: 2, start: 0, velocity: 0.8 }],
    });
    const editor = createNoteEditor({
      id: "melody",
      length: () => MELODY.length,
      notes,
      places: {
        ...placesOf({ beatsPerBar: 4, beatUnit: 4 }),
        length: () => MELODY.length,
      },
      range: MELODY.range,
    });
    const frame = document.createElement("div");
    const scroller = sized(document.createElement("div"), {
      clientHeight: 200,
      scrollHeight: 61 * editor.notesRows.state().rowHeight,
    });
    scroller.dataset.slot = "timeline-viewport";
    const lanes = sized(document.createElement("div"), { offsetHeight: 80 });
    lanes.dataset.slot = "piano-roll-lanes";
    scroller.appendChild(lanes);
    frame.appendChild(scroller);
    const stop = bindNoteRows(frame, notes, editor.notesRows);
    // The rows seen are the 120 px over the lanes: the note sits in them, not under the lanes.
    expect(scroller.scrollTop).toBe(editor.notesRows.scrollToShow([40], 120));
    expect(scroller.scrollTop).not.toBe(
      editor.notesRows.scrollToShow([40], 200)
    );
    stop();
    editor.destroy();
  });
});
