import type { Settings } from "@/lab/types";

/** The note sequence, what edits it in the piano roll and the roll, as an app would write them for these settings. */
export function melodyCode(settings: Settings) {
  const confirm = settings.confirm ? ', { confirm: "Edits the melody" }' : "";
  const guard = settings.cancel
    ? `
melody.guard((edits, details) => {
  if (details.source === "agent") {
    details.cancel();
  }
});
`
    : "";
  const head = `const melody = createSequence(
  {
    id: "melody",
    kind: "notes",
    label: "Melody",
    length: 16,
    range: { min: 36, max: 96 },
    step: 0.25,
  }${confirm}
);
// What edits it in a roll: its tools, its grid, its view and its commands.
const editor = createNoteEditor({
  id: "melody",
  length: () => 16,
  notes: melody,
  places: placesOf({ beatsPerBar: 4, beatUnit: 4 }),
  // A key pressed, a note drawn or moved, heard.
  play: (note) => instrument.play(note),
});
${guard}
const agent = createModelAgent({ page: createAgent() });
agent.register(melody);
agent.register(editor.notesView);
agent.register(editor.tools);
agent.register(editor.notesGrid);
agent.register(editor.commands);
`;
  if (settings.web && !settings.offscreen) {
    return `import { createAgent } from "@ui-sdk/web/agent";
import { noteRoll } from "@/lab/experiments/note-roll.web";
import { createModelAgent } from "@/models/agent";
import { createNoteEditor } from "@/models/note-editor";
import { bindNoteTools } from "@/models/note-editor/bar";
import { createSequence } from "@/models/sequence";
import { placesOf } from "@/models/time";

${head}
// The panel: room for the tools of the notes, then the roll.
const panel = document.querySelector("#melody");
const tools = document.createElement("div");
tools.setAttribute("data-note-tools", "");
panel.append(tools, noteRoll(editor).element);
// The bar of tools there, and their keys over the panel.
bindNoteTools(panel, editor, () => true);
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const panel = useRef<HTMLDivElement>(null);
  // The bar of tools in the head, and their keys over the panel.
  useEffect(
    () =>
      panel.current
        ? bindNoteTools(panel.current, editor, () => true)
        : undefined,
    []
  );
  return (
    <div ref={panel}>
      <div data-note-tools="" />
      <NoteRoll editor={editor} />
    </div>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useRef } from "react";
import { NoteRoll } from "@/lab/experiments/note-roll";
import { createModelAgent } from "@/models/agent";
import { createNoteEditor } from "@/models/note-editor";
import { bindNoteTools } from "@/models/note-editor/bar";
import { createSequence } from "@/models/sequence";
import { placesOf } from "@/models/time";

${head}
export function MelodyEditor() {
${views}
}
`;
}
