import { createApp, defineComponent, h } from "vue";
import { useNoteRoll } from "@/lab/experiments/note-roll.vue";
import {
  MELODY,
  MELODY_HEAD_CLASS,
  MELODY_TITLE_CLASS,
} from "@/lab/experiments/piano-roll/piano-roll.model";
import { TransportBar } from "@/lab/experiments/transport-bar.vue";
import {
  bindNoteTools,
  NOTE_TOOLS_CLASS,
} from "@/lib/models/arrangement/note-bar";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/lib/models/arrangement/transport-keys";
import type { Meter } from "@/lib/models/meter";
import type { NoteEditor } from "@/lib/models/note-editor";
import { bindRecordingNotes } from "@/lib/models/note-editor/recording-notes";
import type { NoteRecording } from "@/lib/models/recording";
import { positionSourceOf, type Transport } from "@/lib/models/transport";

/**
 * The melody in Vue, as in React: its head, with its name and the tools of
 * its notes, over the Vue note roll, the playhead where the transport is,
 * the notes being recorded as they come, the tools' keys over both and the
 * transport's over the page. Returns how to take it away.
 */
export function mountPianoRollVue(
  into: Element,
  {
    editor,
    meter,
    recording,
    transport,
  }: {
    editor: NoteEditor;
    meter: Meter;
    recording: NoteRecording;
    transport: Transport;
  }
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
    bindTransportKeys(panel, { meter, recording, transport }),
    bindRecordingNotes(panel, recording),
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

/** The melody's transport bar in Vue, as React's: play, record, the loop, the metronome, the count-in, the position and the tempo. Returns how to take it away. */
export function mountTransportBarVue(
  into: Element,
  {
    meter,
    recording,
    transport,
  }: { meter: Meter; recording: NoteRecording; transport: Transport }
) {
  const app = createApp(
    defineComponent(
      () => () =>
        h(TransportBar, {
          countable: true,
          meter,
          metronomable: true,
          recording,
          shortcuts: transportSwitchKeys,
          transport,
        })
    )
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
