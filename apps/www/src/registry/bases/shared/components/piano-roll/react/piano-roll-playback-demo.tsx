import { useEffect, useMemo, useRef } from "react";
import { pageAgent } from "@/models/agent";
import { createMeter } from "@/models/meter";
import { createNoteEditor } from "@/models/note-editor";
import type { NoteEvent } from "@/models/recording";
import { createSequence, type SequenceSpec } from "@/models/sequence";
import { placesOf } from "@/models/time";
import { createTransport, positionSourceOf } from "@/models/transport";
import { NoteRoll } from "@/registry/bases/shared/audio-ui/panels/note-roll";
import { usePlaySwitch } from "@/registry/bases/shared/hooks/devices/use-play-switch";
import { createMelodyPlayer } from "@/registry/lib/arrangement/arrangement-player";
import { webAudio } from "@/registry/lib/web-audio";

/** A bar of notes over an octave, C4 to C5, on a grid of sixteenths. */
const PHRASE: SequenceSpec = {
  id: "phrase",
  kind: "notes",
  label: "Phrase",
  length: 4,
  range: { max: 72, min: 60 },
  step: 0.25,
};

/** The notes to start from, in beats, each on the row of its pitch. */
const NOTES = [
  { id: "1", lane: "60", length: 0.5, start: 0, velocity: 0.9 },
  { id: "2", lane: "64", length: 0.5, start: 0.5, velocity: 0.5 },
  { id: "3", lane: "67", length: 0.5, start: 1, velocity: 0.8 },
  { id: "4", lane: "72", length: 0.5, start: 1.5, velocity: 1 },
  { id: "5", lane: "71", length: 0.25, start: 2.25, velocity: 0.4 },
  { id: "6", lane: "67", length: 0.75, start: 2.5, velocity: 0.7 },
  { id: "7", lane: "62", length: 0.75, start: 3.25, velocity: 0.6 },
];

/**
 * A bar on loop over the models: its notes held by a sequence, edited in a
 * piano roll, and played by a transport through the arrangement's player, so
 * an edit is heard on the next pass and a note drawn or moved is heard at
 * once. It plays while the play switch of its session is on. An agent edits
 * the notes and plays them through the page's agent.
 */
export default function PianoRollPlaybackDemo() {
  // What plays a note drawn or moved: the player there, made with the models.
  const played = useRef<((event: NoteEvent) => void) | undefined>(undefined);
  const { editor, meter, notes, transport } = useMemo(() => {
    const phrase = createSequence(PHRASE, { items: NOTES });
    const bar = createMeter({ length: PHRASE.length });
    const looped = createTransport({ meter: bar });
    looped.loop(0, PHRASE.length);
    return {
      editor: createNoteEditor({
        id: PHRASE.id,
        length: () => PHRASE.length,
        notes: phrase,
        places: placesOf({ beatsPerBar: 4, beatUnit: 4 }),
        play: (event) => played.current?.(event),
        range: PHRASE.range,
      }),
      meter: bar,
      notes: phrase,
      transport: looped,
    };
  }, []);
  useEffect(() => {
    const player = createMelodyPlayer({
      context: () => webAudio.getContext(),
      meter,
      notes,
      transport,
    });
    played.current = player.play;
    return () => {
      played.current = undefined;
      player.dispose();
    };
  }, [meter, notes, transport]);
  // Only the switch starts and stops it: an edit goes on playing.
  const { playing } = usePlaySwitch();
  useEffect(() => {
    if (playing) {
      transport.play();
    } else {
      transport.stop();
    }
  }, [playing, transport]);
  useEffect(() => {
    const agent = pageAgent();
    const stops = [notes, transport].map((model) => agent.register(model));
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [notes, transport]);
  const position = useMemo(() => positionSourceOf(transport), [transport]);

  return (
    <div className="relative h-64 w-full overflow-hidden rounded-md border">
      <div className="absolute inset-0">
        <NoteRoll editor={editor} position={position} />
      </div>
    </div>
  );
}
