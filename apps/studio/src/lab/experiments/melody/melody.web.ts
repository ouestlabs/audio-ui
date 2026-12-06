import {
  MELODY,
  MELODY_HEAD_CLASS,
  MELODY_TITLE_CLASS,
} from "@/lab/experiments/melody/melody.model";
import { noteRoll } from "@/lab/experiments/note-roll.web";
import type { NoteEditor } from "@/models/note-editor";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/note-editor/bar";

/**
 * The melody as elements, as in React: its head, with its name and the tools
 * of its notes, over `audio-ui-piano-roll` in an `audio-ui-timeline`, and the
 * tools' keys over both. Returns how to take it away.
 */
export function mountMelodyElements(into: Element, editor: NoteEditor) {
  const title = document.createElement("span");
  title.className = MELODY_TITLE_CLASS;
  title.textContent = MELODY.label;
  const tools = document.createElement("div");
  tools.className = NOTE_TOOLS_CLASS;
  tools.setAttribute("data-note-tools", "");
  const head = document.createElement("div");
  head.className = MELODY_HEAD_CLASS;
  head.append(title, tools);
  const roll = noteRoll(editor);
  const body = document.createElement("div");
  body.className = "min-h-0 flex-1";
  body.append(roll.element);
  const panel = document.createElement("div");
  panel.className = "flex h-full w-full flex-col";
  panel.append(head, body);
  into.append(panel);
  // The roll always shows the notes: the keys are theirs.
  const unbindTools = bindNoteTools(panel, editor, () => true);
  return {
    remove: () => {
      unbindTools();
      roll.remove();
      panel.remove();
    },
  };
}
