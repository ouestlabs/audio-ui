import { type ReactNode, useCallback, useEffect, useMemo, useRef } from "react";
import { getAgent } from "@/lab/agent/bridge";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import {
  MELODY,
  MELODY_HEAD_CLASS,
  MELODY_TITLE_CLASS,
  PHRASE,
} from "@/lab/experiments/melody/melody.model";
import { createMelodyPlayer } from "@/lab/experiments/melody/melody.player";
import { Mounted } from "@/lab/experiments/mounted";
import { NoteRoll } from "@/lab/experiments/note-roll";
import { TransportBar } from "@/lab/experiments/transport/transport-bar";
import type { BenchProps } from "@/lab/types";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/arrangement/transport-keys";
import { createModelHistory } from "@/models/history";
import { createMeter, type Meter } from "@/models/meter";
import { createNoteEditor, type NoteEditor } from "@/models/note-editor";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/note-editor/bar";
import type { NoteEvent } from "@/models/recording";
import { createSequence } from "@/models/sequence";
import { placesOf } from "@/models/time";
import {
  createTransport,
  positionSourceOf,
  type Transport,
} from "@/models/transport";

/** Where the melody is, in bars of four beats, as an agent names a place: it ends with the melody. */
const PLACES = {
  ...placesOf({ beatsPerBar: 4, beatUnit: 4 }),
  length: () => MELODY.length,
};

/** The melody's head and its roll, as in Vue and on the web: its name, the tools of its notes, their keys over both and the transport's over the page, the playhead where the transport is. */
function Views({
  editor,
  meter,
  transport,
}: {
  editor: NoteEditor;
  meter: Meter;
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
      bindTransportKeys(element, { meter, transport }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [editor, meter, transport]);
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
 * crossing the notes. The agent writes, moves and selects the notes by name
 * and in bars, the same Sequence a step grid edits, drives the tools, the
 * grid, the view and the commands as a person does, and plays the melody,
 * with the roll gone too.
 */
export function MelodyBench({ confirm, onChange, settings }: BenchProps) {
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
      }),
    };
  }, [confirm]);
  // Heard through the arrangement's player, one MIDI track of the melody's notes; nothing rings on once the melody goes.
  useEffect(() => {
    const player = createMelodyPlayer({ meter, notes: sequence, transport });
    played.current = player.play;
    return () => {
      played.current = undefined;
      player.dispose();
    };
  }, [meter, sequence, transport]);

  useEffect(() => {
    const agent = getAgent();
    const stops = [
      agent.register(sequence),
      agent.register(editor.notesView),
      agent.register(editor.tools),
      agent.register(editor.notesGrid),
      agent.register(editor.commands),
      agent.register(transport),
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
  }, [editor, onChange, sequence, transport]);
  useEffect(() => () => editor.destroy(), [editor]);

  const mountVue = useCallback(
    async (into: Element) => {
      const { mountMelodyVue } = await import(
        "@/lab/experiments/melody/melody.vue"
      );
      return mountMelodyVue(into, { editor, meter, transport });
    },
    [editor, meter, transport]
  );
  const mountVueBar = useCallback(
    async (into: Element) => {
      const { mountTransportBarVue } = await import(
        "@/lab/experiments/melody/melody.vue"
      );
      return mountTransportBarVue(into, { meter, transport });
    },
    [meter, transport]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountMelodyElements } = await import(
        "@/lab/experiments/melody/melody.web"
      );
      return mountMelodyElements(into, { editor, meter, transport });
    },
    [editor, meter, transport]
  );
  const mountWebBar = useCallback(
    async (into: Element) => {
      const { mountTransportBarElement } = await import(
        "@/lab/experiments/melody/melody.web"
      );
      return mountTransportBarElement(into, { meter, transport });
    },
    [meter, transport]
  );

  // The transport bar in the bench's bar, beside undo and redo, each view's own.
  let bar: ReactNode = (
    <TransportBar
      meter={meter}
      metronomable
      shortcuts={transportSwitchKeys}
      transport={transport}
    />
  );
  let views = <Views editor={editor} meter={meter} transport={transport} />;
  if (settings.offscreen) {
    bar = null;
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the melody, its tools and its transport are still there for the
        agent.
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
