import { type ReactNode, useCallback, useEffect, useMemo, useRef } from "react";
import { HistoryButtons } from "@/components/audio-ui/history-buttons";
import { NoteRoll } from "@/components/audio-ui/note-roll";
import { TransportBar } from "@/components/audio-ui/transport-bar";
import { getAgent } from "@/lab/agent/bridge";
import { Mounted } from "@/lab/experiments/mounted";
import {
  MELODY,
  MELODY_HEAD_CLASS,
  MELODY_TITLE_CLASS,
  PHRASE,
} from "@/lab/experiments/piano-roll/piano-roll.model";
import type { BenchProps } from "@/lab/types";
import { createMelodyPlayer } from "@/lib/arrangement-player";
import { createMidiInput } from "@/lib/engine/midi";
import { createModelHistory } from "@/lib/models/history";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/lib/models/menus/note-bar";
import { createMeter, type Meter } from "@/lib/models/meter";
import { createNoteEditor, type NoteEditor } from "@/lib/models/note-editor";
import { bindRecordingNotes } from "@/lib/models/note-editor/recording-notes";
import {
  createNoteRecording,
  type NoteEvent,
  type NoteRecording,
} from "@/lib/models/recording";
import { createSequence } from "@/lib/models/sequence";
import { placesOf } from "@/lib/models/time";
import {
  createTransport,
  positionSourceOf,
  type Transport,
} from "@/lib/models/transport";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/lib/models/transport/keys";
import {
  bindMonitor,
  createCodeNotes,
  createDeviceNotes,
  noteInputOf,
} from "@/lib/note-input";
import { webAudio } from "@/lib/web-audio";

/** Where the melody is, in bars of four beats, as an agent names a place: it ends with the melody. */
const PLACES = {
  ...placesOf({ beatsPerBar: 4, beatUnit: 4 }),
  length: () => MELODY.length,
};

/** The melody's head and its roll, as in Vue and on the web: its name, the tools of its notes, their keys over both and the transport's over the page, the playhead where the transport is, the notes being recorded as they come. */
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
    <div className="flex h-full w-full flex-col" ref={panel}>
      <div className={MELODY_HEAD_CLASS}>
        <span className={MELODY_TITLE_CLASS}>{MELODY.label}</span>
        <div className={NOTE_TOOLS_CLASS} data-note-tools="" />
      </div>
      <div className="min-h-0 flex-1">
        <NoteRoll editor={editor} position={position} />
      </div>
    </div>
  );
}

/**
 * A note sequence in the whole piano roll: the tools of its notes in a bar,
 * their commands in its Notes menu, each with its key, a key pressed or a
 * note drawn or moved heard through an instrument, undo and redo; a
 * transport plays it, round its loop, with the metronome, a playhead
 * crossing the notes, and records the notes played into it, from the MIDI
 * devices or made in code, each pass a step. The agent writes, moves and
 * selects the notes by name and in bars, the same Sequence a step grid
 * edits, drives the tools, the grid, the view and the commands as a person
 * does, and plays and records the melody, with the roll gone too.
 */
export function PianoRollBench({ confirm, onChange, settings }: BenchProps) {
  // What plays a key pressed or a note drawn: the player there, made with the models.
  const played = useRef<((event: NoteEvent) => void) | undefined>(undefined);
  // The melody, what edits it in a roll, its history (an edit, a drag or a command is one step), and the transport that plays it, over a meter as long as it.
  const { editor, history, meter, sequence, transport } = useMemo(() => {
    const notes = createSequence(MELODY, { confirm, items: PHRASE });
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
  }, [confirm]);
  // Heard through the arrangement's player, one MIDI track of the melody's notes; nothing rings on once the melody goes.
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
  // Where the notes recorded come from, as the settings say: an arpeggio made in code, or the page's MIDI devices.
  const sources = useMemo(
    () => ({
      code: createCodeNotes(transport),
      midi: createDeviceNotes(createMidiInput()),
    }),
    [transport]
  );
  const playedFrom = settings["notes.midi"] ? sources.midi : sources.code;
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
    const always = playedFrom === sources.midi;
    return bindMonitor({
      monitor: (_, event) => played.current?.(event),
      source: playedFrom,
      tracks: {
        get: () => [
          {
            armed: always || recording.get().recording,
            id: MELODY.id,
            kind: "midi",
            name: MELODY.label,
          },
        ],
        subscribe: recording.subscribe,
      },
    });
  }, [playedFrom, recording, sources]);

  useEffect(() => {
    const agent = getAgent();
    const stops = [
      agent.register(sequence),
      agent.register(editor.notesView),
      agent.register(editor.tools),
      agent.register(editor.notesGrid),
      agent.register(editor.commands),
      agent.register(transport),
      agent.register(recording),
      sequence.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
    ];
    return () => {
      transport.stop();
      for (const stop of stops) {
        stop();
      }
    };
  }, [editor, onChange, recording, sequence, transport]);
  useEffect(() => () => editor.destroy(), [editor]);

  const mountVue = useCallback(
    async (into: Element) => {
      const { mountPianoRollVue } = await import(
        "@/lab/experiments/piano-roll/piano-roll.vue"
      );
      return mountPianoRollVue(into, { editor, meter, recording, transport });
    },
    [editor, meter, recording, transport]
  );
  const mountVueBar = useCallback(
    async (into: Element) => {
      const { mountTransportBarVue } = await import(
        "@/lab/experiments/piano-roll/piano-roll.vue"
      );
      return mountTransportBarVue(into, { meter, recording, transport });
    },
    [meter, recording, transport]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountPianoRollElements } = await import(
        "@/lab/experiments/piano-roll/piano-roll.web"
      );
      return mountPianoRollElements(into, {
        editor,
        meter,
        recording,
        transport,
      });
    },
    [editor, meter, recording, transport]
  );
  const mountWebBar = useCallback(
    async (into: Element) => {
      const { mountTransportBarElement } = await import(
        "@/lab/experiments/piano-roll/piano-roll.web"
      );
      return mountTransportBarElement(into, { meter, recording, transport });
    },
    [meter, recording, transport]
  );

  // The transport bar in the bench's bar, beside undo and redo, each view's own.
  let bar: ReactNode = (
    <TransportBar
      countable
      meter={meter}
      metronomable
      recording={recording}
      shortcuts={transportSwitchKeys}
      transport={transport}
    />
  );
  let views = (
    <Views
      editor={editor}
      meter={meter}
      recording={recording}
      transport={transport}
    />
  );
  if (settings.offscreen) {
    bar = null;
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the melody, its tools, its transport and its recording are
        still there for the agent.
      </p>
    );
  } else if (settings.vue) {
    bar = <Mounted mount={mountVueBar} />;
    views = <Mounted className="h-full [&>div]:h-full" mount={mountVue} />;
  } else if (settings.web) {
    bar = <Mounted mount={mountWebBar} />;
    views = <Mounted className="h-full [&>div]:h-full" mount={mountWeb} />;
  }
  return (
    <div className="flex h-full w-full flex-col">
      <div className="@container/bar flex shrink-0 items-center justify-between gap-6 border-b bg-background px-3 py-2 @max-2xl/bar:gap-2">
        <div className="min-w-0 flex-1" data-agent-hidden>
          {bar}
        </div>
        <HistoryButtons history={history} />
      </div>
      <div className="min-h-0 flex-1">{views}</div>
    </div>
  );
}
