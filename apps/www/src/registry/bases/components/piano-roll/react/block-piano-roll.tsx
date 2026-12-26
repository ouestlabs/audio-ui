import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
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
import { createModelHistory } from "@/models/history";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/menus/note-bar";
import { createMeter, type Meter } from "@/models/meter";
import { createNoteEditor, type NoteEditor } from "@/models/note-editor";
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
import { placesOf } from "@/models/time";
import type { Track } from "@/models/tracks";
import {
  createTransport,
  positionSourceOf,
  type Transport,
} from "@/models/transport";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/transport/keys";
import { useFolded } from "@/registry/bases/audio-ui/elements/transport";
import {
  HistoryButtons,
  HistoryMenuItems,
} from "@/registry/bases/audio-ui/panels/history-buttons";
import { NoteRoll } from "@/registry/bases/audio-ui/panels/note-roll";
import { TransportBar } from "@/registry/bases/audio-ui/panels/transport-bar";
import { createMelodyPlayer } from "@/registry/lib/arrangement/arrangement-player";
import {
  bindMonitor,
  createCodeNotes,
  createDeviceNotes,
  noteInputOf,
} from "@/registry/lib/input/note-input";
import { cn } from "@/registry/lib/utils";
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
    // A basis in px (`flex-1`'s is a share): the browser would otherwise lay the roll out twice, first with no height.
    <div className="flex min-h-0 flex-1 basis-0 flex-col" ref={panel}>
      <div className="flex h-8 shrink-0 items-stretch border-b">
        <span className="min-w-0 flex-1 self-center truncate px-3 font-medium text-xs">
          {MELODY.label}
        </span>
        <div className={NOTE_TOOLS_CLASS} data-note-tools="" />
      </div>
      {/* The roll fills what is left and adds nothing to the block's height: it scrolls inside. */}
      <div className="relative min-h-0 flex-1 basis-0">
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
        tempoOnCommit: true,
      }),
    };
  }, []);
  // Heard through the arrangement's player; nothing rings on once the melody goes.
  useEffect(() => {
    const player = createMelodyPlayer({
      context: () => webAudio.getContext(),
      meter,
      notes: sequence,
      transport,
    });
    played.current = player.play;
    return () => {
      played.current = undefined;
      player.dispose();
    };
  }, [meter, sequence, transport]);
  const [input, setInput] = useState<InputId>("code");
  const inputLabel = INPUTS.find((item) => item.value === input)?.label;
  const bar = useRef<HTMLDivElement>(null);
  const folded = useFolded(bar);
  const choose = useCallback((value: string | null) => {
    const picked = INPUTS.find((item) => item.value === value);
    if (picked) {
      setInput(picked.value);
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
      <div
        className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b px-3 py-2 @max-2xl/bar:gap-2"
        ref={bar}
      >
        <div className="min-w-0 flex-1" data-agent-hidden>
          <TransportBar
            countable
            menu={
              folded ? (
                <>
                  <HistoryMenuItems history={history} />
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuSub>
                      <DropdownMenuSubTrigger
                        aria-label={`Record from: ${inputLabel}`}
                      >
                        <span className="flex-1">Record from</span>
                        <span className="text-muted-foreground">
                          {inputLabel}
                        </span>
                      </DropdownMenuSubTrigger>
                      <DropdownMenuSubContent aria-label="Record from">
                        <DropdownMenuRadioGroup
                          onValueChange={choose}
                          value={input}
                        >
                          {INPUTS.map((item) => (
                            <DropdownMenuRadioItem
                              closeOnSelect
                              key={item.value}
                              value={item.value}
                            >
                              {item.label}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuSubContent>
                    </DropdownMenuSub>
                  </DropdownMenuGroup>
                </>
              ) : null
            }
            meter={meter}
            metronomable
            recording={recording}
            shortcuts={transportSwitchKeys}
            transport={transport}
          />
        </div>
        {/* Where the bar has no room, the input and the history go into the transport's ⋯: the history stays mounted, for its keys. */}
        <div
          className={cn(
            "flex shrink-0 items-center gap-6 @max-2xl/bar:gap-2",
            folded && "hidden"
          )}
        >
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
