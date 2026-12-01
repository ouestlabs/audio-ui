import type { Settings } from "@/lab/types";

const LINE_START = /^/gm;

const indent = (text: string, by: string) => text.replaceAll(LINE_START, by);

/** The piano roll's code, as an app would write it for these settings. */
export function pianoRollCode(settings: Settings) {
  const wrapper = [
    'className="h-72 w-[32rem]"',
    settings.rtl && 'dir="rtl"',
    settings.confirm && 'data-agent-confirm="Edits the notes"',
    settings.secret && "data-agent-secret",
  ]
    .filter((part) => typeof part === "string")
    .join(" ");
  const body = `<div ${wrapper}>
  <Timeline duration={16} snapStep={1}>
    <PianoRoll
      className="h-full"${settings.disabled ? "\n      disabled" : ""}
      maxPitch={72}
      minPitch={60}
      onValueChange={setNotes}
      value={notes}
    >
      <PianoRollViewport>
        <PianoRollStrip className="flex-1" lead={<PianoRollKeys />}>
          <PianoRollGrid aria-label="Notes" gridStep={1} />
        </PianoRollStrip>
      </PianoRollViewport>
    </PianoRoll>
  </Timeline>
</div>`;

  return `import { useState } from "react";
import type { Note } from "@/components/audio-ui/piano-roll/core";
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollStrip,
  PianoRollViewport,
} from "@/components/audio-ui/piano-roll";
import { Timeline } from "@/components/audio-ui/timeline";

export function NoteEditor() {
  const [notes, setNotes] = useState<Note[]>([]);

  return (
${indent(body, "    ")}
  );
}
`;
}
