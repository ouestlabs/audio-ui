import {
  MELODY,
  MELODY_HEAD_CLASS,
  MELODY_TITLE_CLASS,
} from "@/lab/experiments/melody/melody.model";
import { noteRoll } from "@/lab/experiments/note-roll.web";
import { transportBarElement } from "@/lab/experiments/transport/transport-bar.web";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/arrangement/transport-keys";
import type { Meter } from "@/models/meter";
import type { NoteEditor } from "@/models/note-editor";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/note-editor/bar";
import { positionSourceOf, type Transport } from "@/models/transport";

/**
 * The melody as elements, as in React: its head, with its name and the tools
 * of its notes, over `audio-ui-piano-roll` in an `audio-ui-timeline`, the
 * playhead where the transport is, the tools' keys over both and the
 * transport's over the page. Returns how to take it away.
 */
export function mountMelodyElements(
  into: Element,
  {
    editor,
    meter,
    transport,
  }: { editor: NoteEditor; meter: Meter; transport: Transport }
) {
  const title = document.createElement("span");
  title.className = MELODY_TITLE_CLASS;
  title.textContent = MELODY.label;
  const tools = document.createElement("div");
  tools.className = NOTE_TOOLS_CLASS;
  tools.setAttribute("data-note-tools", "");
  const head = document.createElement("div");
  head.className = MELODY_HEAD_CLASS;
  head.append(title, tools);
  const roll = noteRoll(editor, { position: positionSourceOf(transport) });
  const body = document.createElement("div");
  body.className = "min-h-0 flex-1";
  body.append(roll.element);
  const panel = document.createElement("div");
  panel.className = "flex h-full w-full flex-col";
  panel.append(head, body);
  into.append(panel);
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
      roll.remove();
      panel.remove();
    },
  };
}

/** The melody's transport bar as `audio-ui-transport`, as React's: play, the loop, the metronome, the position and the tempo. Returns how to take it away. */
export function mountTransportBarElement(
  into: Element,
  { meter, transport }: { meter: Meter; transport: Transport }
) {
  const bar = transportBarElement({
    meter,
    metronomable: true,
    shortcuts: transportSwitchKeys,
    transport,
  });
  into.append(bar.element);
  return bar;
}
