import { useCallback, useEffect, useMemo, useRef } from "react";
import { getAgent } from "@/lab/agent/bridge";
import { HistoryButtons } from "@/lab/experiments/history-buttons";
import {
  MELODY,
  MELODY_HEAD_CLASS,
  MELODY_TITLE_CLASS,
  PHRASE,
} from "@/lab/experiments/melody/melody.model";
import { createMelodySound } from "@/lab/experiments/melody/melody.sound";
import { Mounted } from "@/lab/experiments/mounted";
import { NoteRoll } from "@/lab/experiments/note-roll";
import type { BenchProps } from "@/lab/types";
import { createModelHistory } from "@/models/history";
import { createNoteEditor, type NoteEditor } from "@/models/note-editor";
import { bindNoteTools, NOTE_TOOLS_CLASS } from "@/models/note-editor/bar";
import { createSequence } from "@/models/sequence";
import { placesOf } from "@/models/time";

/** Where the melody is, in bars of four beats, as an agent names a place: it ends with the melody. */
const PLACES = {
  ...placesOf({ beatsPerBar: 4, beatUnit: 4 }),
  length: () => MELODY.length,
};

/** The melody's head and its roll, as in Vue and on the web: its name, the tools of its notes, and their keys over both. */
function Views({ editor }: { editor: NoteEditor }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = panel.current;
    // The roll always shows the notes: the keys are theirs.
    return element ? bindNoteTools(element, editor, () => true) : undefined;
  }, [editor]);
  return (
    <div className="flex h-full w-full flex-col" ref={panel}>
      <div className={MELODY_HEAD_CLASS}>
        <span className={MELODY_TITLE_CLASS}>{MELODY.label}</span>
        <div className={NOTE_TOOLS_CLASS} data-note-tools="" />
      </div>
      <div className="min-h-0 flex-1">
        <NoteRoll editor={editor} />
      </div>
    </div>
  );
}

/**
 * A note sequence in the whole piano roll: the tools of its notes in a bar,
 * their commands in its Notes menu, each with its key, a key pressed or a
 * note drawn or moved heard through an instrument, undo and redo. The agent
 * writes, moves and selects the notes by name and in bars, the same Sequence
 * a step grid edits, and drives the tools, the grid, the view and the
 * commands as a person does, with the roll gone too.
 */
export function MelodyBench({ confirm, onChange, settings }: BenchProps) {
  // The melody, what edits it in a roll and its history: an edit, a drag or a command is one step.
  const { editor, history, sequence, sound } = useMemo(() => {
    const notes = createSequence(MELODY, { confirm, items: PHRASE });
    const heard = createMelodySound();
    const made = createModelHistory();
    made.track(notes);
    return {
      editor: createNoteEditor({
        id: MELODY.id,
        length: () => MELODY.length,
        notes,
        places: PLACES,
        play: heard.play,
        range: MELODY.range,
      }),
      history: made,
      sequence: notes,
      sound: heard,
    };
  }, [confirm]);

  useEffect(() => {
    const agent = getAgent();
    const stops = [
      agent.register(sequence),
      agent.register(editor.notesView),
      agent.register(editor.tools),
      agent.register(editor.notesGrid),
      agent.register(editor.commands),
      sequence.guard((_, details) => {
        onChange({ cancel: details.cancel, source: details.source });
      }),
    ];
    return () => {
      for (const stop of stops) {
        stop();
      }
    };
  }, [editor, onChange, sequence]);
  // Nothing rings on once the melody goes.
  useEffect(
    () => () => {
      editor.destroy();
      sound.dispose();
    },
    [editor, sound]
  );

  const mountVue = useCallback(
    async (into: Element) => {
      const { mountMelodyVue } = await import(
        "@/lab/experiments/melody/melody.vue"
      );
      return mountMelodyVue(into, editor);
    },
    [editor]
  );
  const mountWeb = useCallback(
    async (into: Element) => {
      const { mountMelodyElements } = await import(
        "@/lab/experiments/melody/melody.web"
      );
      return mountMelodyElements(into, editor);
    },
    [editor]
  );

  let views = <Views editor={editor} />;
  if (settings.offscreen) {
    views = (
      <p className="p-6 text-muted-foreground text-sm">
        No view: the melody and its tools are still there for the agent.
      </p>
    );
  } else if (settings.vue) {
    views = <Mounted className="h-full [&>div]:h-full" mount={mountVue} />;
  } else if (settings.web) {
    views = <Mounted className="h-full [&>div]:h-full" mount={mountWeb} />;
  }
  return (
    <div className="flex h-full w-full flex-col">
      <div className="@container/bar flex shrink-0 justify-end border-b bg-background px-3 py-2">
        <HistoryButtons history={history} />
      </div>
      <div className="min-h-0 flex-1">{views}</div>
    </div>
  );
}
