import { createApp, defineComponent, h } from "vue";
import {
  MELODY,
  MELODY_HEAD_CLASS,
  MELODY_TITLE_CLASS,
} from "@/lab/experiments/melody/melody.model";
import { useNoteRoll } from "@/lab/experiments/note-roll.vue";
import type { NoteEditor } from "@/models/note-editor";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/note-editor/bar";

/**
 * The melody in Vue, as in React: its head, with its name and the tools of
 * its notes, over the Vue note roll, and the tools' keys over both. Returns
 * how to take it away.
 */
export function mountMelodyVue(into: Element, editor: NoteEditor) {
  const panel = document.createElement("div");
  panel.className = "flex h-full w-full flex-col";
  into.append(panel);
  const app = createApp(
    defineComponent(() => {
      const roll = useNoteRoll(editor);
      return () => [
        h("div", { class: MELODY_HEAD_CLASS }, [
          h("span", { class: MELODY_TITLE_CLASS }, MELODY.label),
          h("div", { class: NOTE_TOOLS_CLASS, "data-note-tools": "" }),
        ]),
        h("div", { class: "min-h-0 flex-1" }, [roll()]),
      ];
    })
  );
  app.mount(panel);
  // The roll always shows the notes: the keys are theirs.
  const unbindTools = bindNoteTools(panel, editor, () => true);
  return {
    remove: () => {
      unbindTools();
      app.unmount();
      panel.remove();
    },
  };
}
