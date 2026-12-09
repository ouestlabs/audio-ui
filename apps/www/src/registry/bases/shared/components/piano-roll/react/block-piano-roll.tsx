import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createMidiInput } from "@/engine/midi";
import { pageAgent } from "@/models/agent";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/arrangement/transport-keys";
import { createModelHistory } from "@/models/history";
import { createMeter, type Meter } from "@/models/meter";
import { createNoteEditor, type NoteEditor } from "@/models/note-editor";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/note-editor/bar";
import { bindRecordingNotes } from "@/models/note-editor/recording-notes";
import {
  createNoteRecording,
  type NoteEvent,
  type NoteRecording,
} from "@/models/recording";
import {
  createSequence,
  type Item,
  type SequenceSpec,
} from "@/models/sequence";
import { notesIn } from "@/models/sources/played";
import { placesOf } from "@/models/time";
import type { Track } from "@/models/tracks";
import {
  createTransport,
  positionSourceOf,
  type Transport,
} from "@/models/transport";
import { HistoryButtons } from "@/registry/bases/shared/audio-ui/panels/history-buttons";
import { NoteRoll } from "@/registry/bases/shared/audio-ui/panels/note-roll";
import { TransportBar } from "@/registry/bases/shared/audio-ui/panels/transport-bar";
import { createArrangementPlayer } from "@/registry/lib/arrangement/arrangement-player";
import {
  bindMonitor,
  createCodeNotes,
  createDeviceNotes,
  noteInputOf,
} from "@/registry/lib/input/note-input";
import { webAudio } from "@/registry/lib/web-audio";

/** Four bars of notes over five octaves, C2 to C7, on a grid of sixteenths. */
const MELODY: SequenceSpec = {
  id: "melody",
  kind: "notes",
  label: "Melody",
  length: 16,
  range: { max: 96, min: 36 },
  step: 0.25,
};

/** A phrase to start from. */
const PHRASE: Item[] = [
  { id: "a", lane: "64", length: 2, start: 0, velocity: 0.8 },
  { id: "b", lane: "67", length: 1, start: 4, velocity: 0.6 },
];

/** Where the melody is, in bars of four beats, as an agent names a place: it ends with the melody. */
const PLACES = {
  ...placesOf({ beatsPerBar: 4, beatUnit: 4 }),
  length: () => MELODY.length,
};

/** The melody's one track, as the arrangement's player hears a MIDI track. */
const TRACK: Track = { id: MELODY.id, kind: "midi", name: MELODY.label };

/** Where the notes recorded come from: an arpeggio made in code, or the page's MIDI devices. */
type InputId = "code" | "midi";

const INPUTS: { label: string; value: InputId }[] = [
  { label: "Arpeggio", value: "code" },
  { label: "MIDI devices", value: "midi" },
];

const unchanging = () => () => undefined;

/**
 * What the melody is heard through: the arrangement's player, given the
 * melody as one MIDI track holding one clip as long as its meter, so its
 * notes play through the electric piano on the audio clock as the transport
 * plays, round the loop, with the metronome's clicks and the count-in's. A
 * key played live is heard through the same instrument (`play`).
 */
function createMelodyPlayer({
  meter,
  notes,
  transport,
}: {
  meter: Meter;
  notes: ReturnType<typeof createSequence>;
  transport: Transport;
}) {
  const player = createArrangementPlayer({
    automation: {
      held: () => undefined,
      points: () => [],
      subscribe: unchanging,
    },
    context: () => webAudio.getContext(),
    meter,
    sequence: {
      get: () => [
        {
          id: "melody-clip",
          lane: TRACK.id,
          length: meter.length(),
          source: notes.id,
          start: 0,
        },
      ],
      subscribe: meter.subscribe,
    },
    sources: {
      notesOf: () =>
        notesIn(notes.get(), {
          at: 0,
          length: meter.length(),
          offset: 0,
          reversed: false,
          source: notes.id,
        }),
      source: () => undefined,
      subscribe: notes.subscribe,
    },
    tracks: {
      get: () => [TRACK],
      heard: () => true,
      parameters: () => [],
      subscribe: unchanging,
    },
    transport,
  });
  return {
    dispose: player.dispose,
    play: (event: NoteEvent) => player.monitor([TRACK.id], event),
  };
}

/** The melody's head and its roll: its name, the tools of its notes, their keys and the transport's over the page, the playhead where the transport is, the notes being recorded as they come. */
function Views({
  editor,
  meter,
  recording,
  transport,
}: {
  editor: NoteEditor;
  meter: Meter;
  recording: NoteRecording;
  transport: Transport;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const position = useMemo(() => positionSourceOf(transport), [transport]);
  useEffect(() => {
    const element = panel.current;
    if (!element) {
      return;
    }
    // The roll always shows the notes: the keys are theirs.
    const stops = [
      bindNoteTools(element, editor, () => true),
      bindTransportKeys(element, { meter, recording, transport }),
      bindRecordingNotes(element, recording),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [editor, meter, recording, transport]);
  return (
    <div className="flex min-h-0 flex-1 flex-col" ref={panel}>
      <div className="flex h-8 shrink-0 items-stretch border-b">
        <span className="min-w-0 flex-1 self-center truncate px-3 font-medium text-xs">
          {MELODY.label}
        </span>
        <div className={NOTE_TOOLS_CLASS} data-note-tools="" />
      </div>
      {/* The roll fills what is left and adds nothing to the block's height: it scrolls inside. */}
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <NoteRoll editor={editor} position={position} />
        </div>
      </div>
    </div>
  );
}

/**
 * A melody in the whole piano roll: the tools of its notes in a bar, their
 * commands in its Notes menu, each with its key, a key pressed or a note
 * drawn or moved heard through an instrument, undo and redo; a transport
 * plays it round its loop, with the metronome, a playhead crossing the
 * notes, and records the notes played into it, from the MIDI devices or an
 * arpeggio made in code, each pass a step. An agent reaches the melody, the
 * tools, the grid, the view, the commands, the transport and the recording
 * through the page's agent.
 */
export default function BlockPianoRoll() {
  // What plays a key pressed or a note drawn: the player there, made with the models.
  const played = useRef<((event: NoteEvent) => void) | undefined>(undefined);
  // The melody, what edits it in a roll, its history (an edit, a drag or a command is one step), and the transport that plays it, over a meter as long as it.
  const { editor, history, meter, sequence, transport } = useMemo(() => {
    const notes = createSequence(MELODY, { items: PHRASE });
    const made = createModelHistory();
    made.track(notes);
    const bars = createMeter({ length: MELODY.length });
    return {
      editor: createNoteEditor({
        id: MELODY.id,
        length: () => MELODY.length,
        notes,
        places: PLACES,
        play: (event) => played.current?.(event),
        range: MELODY.range,
      }),
      history: made,
      meter: bars,
      sequence: notes,
      transport: createTransport({
        id: "melody-transport",
        label: "Melody transport",
        meter: bars,
      }),
    };
  }, []);
  // Heard through the arrangement's player; nothing rings on once the melody goes.
  useEffect(() => {
    const player = createMelodyPlayer({ meter, notes: sequence, transport });
    played.current = player.play;
    return () => {
      played.current = undefined;
      player.dispose();
    };
  }, [meter, sequence, transport]);
  const [input, setInput] = useState<InputId>("code");
  const choose = useCallback((value: InputId | null) => {
    if (value) {
      setInput(value);
    }
  }, []);
  const sources = useMemo(
    () => ({
      code: createCodeNotes(transport),
      midi: createDeviceNotes(createMidiInput()),
    }),
    [transport]
  );
  const playedFrom = sources[input];
  const chosen = useRef(playedFrom);
  chosen.current = playedFrom;
  // The notes played into the melody, each pass one step of its history.
  const recording = useMemo(
    () =>
      createNoteRecording({
        id: "melody-recording",
        input: noteInputOf(() => chosen.current),
        label: "Melody recording",
        sequence,
        transport,
      }),
    [sequence, transport]
  );
  useEffect(() => () => recording.destroy(), [recording]);
  // The notes played heard as they come, as an armed MIDI track hears them: while the melody records, and from the MIDI devices always.
  useEffect(() => {
    const always = input === "midi";
    return bindMonitor({
      monitor: (_, event) => played.current?.(event),
      source: playedFrom,
      tracks: {
        get: () => [{ ...TRACK, armed: always || recording.get().recording }],
        subscribe: recording.subscribe,
      },
    });
  }, [input, playedFrom, recording]);
  useEffect(() => {
    const agent = pageAgent();
    const stops = [
      agent.register(sequence),
      agent.register(editor.notesView),
      agent.register(editor.tools),
      agent.register(editor.notesGrid),
      agent.register(editor.commands),
      agent.register(transport),
      agent.register(recording),
    ];
    return () => {
      transport.stop();
      for (const stop of stops) {
        stop();
      }
    };
  }, [editor, recording, sequence, transport]);
  useEffect(() => () => editor.destroy(), [editor]);

  return (
    <div className="cn-audio-panel flex h-full min-h-68 w-full min-w-0 flex-col overflow-hidden border bg-card">
      <div className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b px-3 py-2 @max-2xl/bar:gap-2">
        <div className="min-w-0 flex-1" data-agent-hidden>
          <TransportBar
            countable
            meter={meter}
            metronomable
            recording={recording}
            shortcuts={transportSwitchKeys}
            transport={transport}
          />
        </div>
        <Select items={INPUTS} onValueChange={choose} value={input}>
          <SelectTrigger aria-label="Record from" className="w-36" size="sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {INPUTS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <HistoryButtons history={history} />
      </div>
      <Views
        editor={editor}
        meter={meter}
        recording={recording}
        transport={transport}
      />
    </div>
  );
}
