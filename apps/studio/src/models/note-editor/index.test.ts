import { describe, expect, it } from "bun:test";
import { createNoteEditor } from "@/models/note-editor";
import type { NoteEvent } from "@/models/recording";
import { createSequence } from "@/models/sequence";
import { placesOf } from "@/models/time";

const MELODY = {
  id: "melody",
  kind: "notes" as const,
  label: "Melody",
  length: 16,
  range: { max: 96, min: 36 },
  step: 0.25,
};

/** An editor of a melody, what it plays written down: `on 60 0.5`, `off 60`. */
const setup = (
  options: { audible?: () => boolean; refusal?: () => string } = {}
) => {
  const notes = createSequence(MELODY, {
    items: [{ id: "a", lane: "64", length: 2, start: 0, velocity: 0.8 }],
  });
  const played: string[] = [];
  const editor = createNoteEditor({
    ...options,
    id: "melody",
    length: () => MELODY.length,
    notes,
    places: {
      ...placesOf({ beatsPerBar: 4, beatUnit: 4 }),
      length: () => MELODY.length,
    },
    play: (event: NoteEvent) =>
      played.push(
        event.on ? `on ${event.pitch} ${event.velocity}` : `off ${event.pitch}`
      ),
    range: MELODY.range,
  });
  return { editor, notes, played };
};

describe("createNoteEditor", () => {
  it("names its parts after the notes, each an agent's", () => {
    const { editor } = setup();
    expect(
      [editor.tools, editor.notesGrid, editor.commands, editor.notesView].map(
        (part) => part.label
      )
    ).toEqual([
      "Melody tools",
      "Melody grid",
      "Melody commands",
      "Melody view",
    ]);
    // The rows a roll draws: the notes' range.
    expect([editor.notesRows.min, editor.notesRows.max]).toEqual([36, 96]);
  });

  it("auditions a pitch while its tools preview, read by its tools, and lets it go once they stop", () => {
    const { editor, played } = setup();
    editor.audition(60, 0.5);
    expect(editor.sounding()).toEqual([60]);
    expect(editor.tools.agent.read()).toMatchObject({ sounding: ["C4"] });
    editor.audition(60, 0);
    expect(editor.sounding()).toEqual([]);
    expect(editor.tools.agent.read()).not.toHaveProperty("sounding");
    // Held when the preview stops, it is let go; then nothing sounds.
    editor.audition(62, 1);
    editor.tools.preview(false);
    editor.audition(64, 1);
    expect(played).toEqual(["on 60 0.5", "off 60", "on 62 1", "off 62"]);
    expect(editor.sounding()).toEqual([]);
  });

  it("sounds nothing while it is not audible or its notes take no edit", () => {
    let audible = false;
    let refusal: string | undefined = "No clip.";
    const { editor, played } = setup({
      audible: () => audible,
      refusal: () => refusal ?? "",
    });
    editor.audition(60, 1);
    audible = true;
    editor.audition(60, 1);
    refusal = undefined;
    editor.audition(60, 1);
    editor.destroy();
    expect(played).toEqual(["on 60 1", "off 60"]);
  });
});
