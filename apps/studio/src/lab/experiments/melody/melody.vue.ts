import { createApp, defineComponent, h } from "vue";
import {
  MELODY,
  MELODY_HEAD_CLASS,
  MELODY_TITLE_CLASS,
} from "@/lab/experiments/melody/melody.model";
import { useNoteRoll } from "@/lab/experiments/note-roll.vue";
import { TransportBar } from "@/lab/experiments/transport/transport-bar.vue";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/arrangement/transport-keys";
import type { Meter } from "@/models/meter";
import type { NoteEditor } from "@/models/note-editor";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/note-editor/bar";
import { positionSourceOf, type Transport } from "@/models/transport";

/**
 * The melody in Vue, as in React: its head, with its name and the tools of
 * its notes, over the Vue note roll, the playhead where the transport is,
 * the tools' keys over both and the transport's over the page. Returns how
 * to take it away.
 */
export function mountMelodyVue(
  into: Element,
  {
    editor,
    meter,
    transport,
  }: { editor: NoteEditor; meter: Meter; transport: Transport }
) {
  const panel = document.createElement("div");
  panel.className = "flex h-full w-full flex-col";
  into.append(panel);
  const position = positionSourceOf(transport);
  const app = createApp(
    defineComponent(() => {
      const roll = useNoteRoll(editor);
      return () => [
        h("div", { class: MELODY_HEAD_CLASS }, [
          h("span", { class: MELODY_TITLE_CLASS }, MELODY.label),
          h("div", { class: NOTE_TOOLS_CLASS, "data-note-tools": "" }),
        ]),
        h("div", { class: "min-h-0 flex-1" }, [roll({ position })]),
      ];
    })
  );
  app.mount(panel);
  // The roll always shows the notes: the keys are theirs.
  const stops = [
    bindNoteTools(panel, editor, () => true),
    bindTransportKeys(panel, { meter, transport }),
  ];
  return {
    remove: () => {
      for (const stop of stops) {
        stop();
      }
      app.unmount();
      panel.remove();
    },
  };
}

/** The melody's transport bar in Vue, as React's: play, the loop, the metronome, the position and the tempo. Returns how to take it away. */
export function mountTransportBarVue(
  into: Element,
  { meter, transport }: { meter: Meter; transport: Transport }
) {
  const app = createApp(
    defineComponent(
      () => () =>
        h(TransportBar, {
          meter,
          metronomable: true,
          shortcuts: transportSwitchKeys,
          transport,
        })
    )
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
