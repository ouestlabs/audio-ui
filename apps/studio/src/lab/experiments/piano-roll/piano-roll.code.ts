import type { Settings } from "@/lab/types";

/** The note sequence, what edits it in the piano roll, the transport that plays it, what records into it, and the roll, as an app would write them for these settings. */
export function pianoRollCode(settings: Settings) {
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
// What plays it: a transport over a meter as long as the melody, its notes heard on the audio clock.
const meter = createMeter({ length: 16 });
const transport = createTransport({ label: "Melody transport", meter });
const player = createMelodyPlayer({
  context: () => webAudio.getContext(),
  meter,
  notes: melody,
  transport,
});
// What records the notes played on the MIDI devices into it, each pass one step.
const devices = createDeviceNotes(createMidiInput());
const recording = createNoteRecording({
  input: noteInputOf(() => devices),
  label: "Melody recording",
  sequence: melody,
  transport,
});
// What edits it in a roll: its tools, its grid, its view and its commands.
const editor = createNoteEditor({
  id: "melody",
  length: () => 16,
  notes: melody,
  places: placesOf({ beatsPerBar: 4, beatUnit: 4 }),
  // A key pressed, a note drawn or moved, heard.
  play: player.play,
});
${guard}
const agent = createModelAgent({ page: createAgent() });
agent.register(melody);
agent.register(editor.notesView);
agent.register(editor.tools);
agent.register(editor.notesGrid);
agent.register(editor.commands);
agent.register(transport);
agent.register(recording);
`;
  if (settings.web && !settings.offscreen) {
    return `import { createAgent } from "@ui-sdk/web/agent";
import {
  createDeviceNotes,
  noteInputOf,
} from "@/lib/note-input";
import { createMelodyPlayer } from "@/lib/arrangement-player";
import { webAudio } from "@/lib/web-audio";
import { noteRoll } from "@/lab/experiments/note-roll.web";
import { transportBarElement } from "@/lab/experiments/transport-bar.web";
import { createMidiInput } from "@/lib/engine/midi";
import { createModelAgent } from "@/lib/models/agent";
import { bindTransportKeys } from "@/lib/models/arrangement/transport-keys";
import { createMeter } from "@/lib/models/meter";
import { createNoteEditor } from "@/lib/models/note-editor";
import { bindNoteTools } from "@/lib/models/arrangement/note-bar";
import { bindRecordingNotes } from "@/lib/models/note-editor/recording-notes";
import { createNoteRecording } from "@/lib/models/recording";
import { createSequence } from "@/lib/models/sequence";
import { placesOf } from "@/lib/models/time";
import { createTransport, positionSourceOf } from "@/lib/models/transport";

${head}
// The panel: the transport bar, room for the tools of the notes, then the roll and its playhead.
const panel = document.querySelector("#melody");
const bar = transportBarElement({
  countable: true,
  meter,
  metronomable: true,
  recording,
  transport,
});
const tools = document.createElement("div");
tools.setAttribute("data-note-tools", "");
const roll = noteRoll(editor, { position: positionSourceOf(transport) });
panel.append(bar.element, tools, roll.element);
// The bar of tools there, their keys over the panel, the transport's over the page, and the notes being recorded over the roll.
bindNoteTools(panel, editor, () => true);
bindTransportKeys(panel, { meter, recording, transport });
bindRecordingNotes(panel, recording);
`;
  }
  const views = settings.offscreen
    ? "  return null;"
    : `  const panel = useRef<HTMLDivElement>(null);
  // The bar of tools in the head, their keys over the panel, the transport's over the page, and the notes being recorded over the roll.
  useEffect(() => {
    if (!panel.current) {
      return;
    }
    const stops = [
      bindNoteTools(panel.current, editor, () => true),
      bindTransportKeys(panel.current, { meter, recording, transport }),
      bindRecordingNotes(panel.current, recording),
    ];
    return () => stops.forEach((stop) => stop());
  }, []);
  // The playhead, where the transport is.
  const position = useMemo(() => positionSourceOf(transport), []);
  return (
    <div ref={panel}>
      <TransportBar
        countable
        meter={meter}
        metronomable
        recording={recording}
        transport={transport}
      />
      <div data-note-tools="" />
      <NoteRoll editor={editor} position={position} />
    </div>
  );`;
  return `import { createAgent } from "@ui-sdk/react/agent";
import { useEffect, useMemo, useRef } from "react";
import {
  createDeviceNotes,
  noteInputOf,
} from "@/lib/note-input";
import { createMelodyPlayer } from "@/lib/arrangement-player";
import { webAudio } from "@/lib/web-audio";
import { NoteRoll } from "@/components/audio-ui/note-roll";
import { TransportBar } from "@/components/audio-ui/transport-bar";
import { createMidiInput } from "@/lib/engine/midi";
import { createModelAgent } from "@/lib/models/agent";
import { bindTransportKeys } from "@/lib/models/arrangement/transport-keys";
import { createMeter } from "@/lib/models/meter";
import { createNoteEditor } from "@/lib/models/note-editor";
import { bindNoteTools } from "@/lib/models/arrangement/note-bar";
import { bindRecordingNotes } from "@/lib/models/note-editor/recording-notes";
import { createNoteRecording } from "@/lib/models/recording";
import { createSequence } from "@/lib/models/sequence";
import { placesOf } from "@/lib/models/time";
import { createTransport, positionSourceOf } from "@/lib/models/transport";

${head}
export function MelodyEditor() {
${views}
}
`;
}
