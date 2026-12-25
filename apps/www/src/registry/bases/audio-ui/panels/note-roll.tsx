import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import type { NoteEditor } from "@/models/note-editor";
import { bindNoteRows } from "@/models/note-editor/rows";
import { useNotes, useTimeAxis, useView } from "@/models/react";
import type { PositionSource } from "@/primitives/timeline";
import {
  PianoRoll,
  PianoRollGrid,
  PianoRollKeys,
  PianoRollLanes,
  PianoRollStrip,
  PianoRollVelocity,
  PianoRollVelocityScale,
  PianoRollViewport,
} from "@/registry/bases/audio-ui/elements/piano-roll";
import {
  Timeline,
  TimelinePlayhead,
} from "@/registry/bases/audio-ui/elements/timeline";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** The rows' height, as `bindNoteRows` writes it when it changes. */
const rowsStyle = (height: number) =>
  ({ "--piano-roll-row-height": `${height}px` }) as CSSProperties;

/**
 * An editor's notes in a piano roll,
 * wherever the roll is: in a timeline over the notes' length, zoomed and
 * scrolled in its viewport, the grid following the zoom and firmer each
 * bar, the rows as tall as the editor says and opened on the notes, under
 * them the lanes its tools show, and a key pressed, a note drawn or moved
 * auditioned. `top` holds strips over the notes and `grid` what the grid
 * shows besides them; with a `position`, its playhead crosses them.
 */
export function NoteRoll({
  editor,
  grid,
  position,
  top,
}: {
  editor: NoteEditor;
  /** What the grid shows besides the notes: a clip's shades. */
  grid?: ReactNode;
  /** Where the transport is in the notes, in beats: a playhead crosses them there. */
  position?: PositionSource;
  /** Strips over the notes: a clip's brace or its region. */
  top?: ReactNode;
}) {
  const { notes, notesAxis: axis, notesRows, notesView, tools } = editor;
  const { pianoRoll, timeline } = useNotes(notes);
  const zoom = useTimeAxis(axis, notes.spec.step);
  const shown = useView(notesView);
  // Draw or select, the rows folded, the scale lit and the lanes shown.
  const { lanes } = useSyncExternalStore(tools.subscribe, tools.get, tools.get);
  // Read as they are told: the React Compiler would keep what a call to the model first gave.
  const roll = useSyncExternalStore(tools.subscribe, tools.roll, tools.roll);
  const { frame } = zoom;
  // A key pressed, a note drawn or moved is heard while the tools preview.
  const heard = useMemo(
    () => ({
      onNoteOff: (pitch: number) => editor.audition(pitch, 0),
      onNoteOn: (pitch: number, details: { velocity: number }) =>
        editor.audition(pitch, details.velocity),
    }),
    [editor]
  );
  // The rows' height, the opening on the notes and Alt + wheel.
  useEffect(() => {
    const element = frame.current;
    return element ? bindNoteRows(element, notes, notesRows) : undefined;
  }, [frame, notes, notesRows]);
  return (
    <div
      className="h-full w-full overflow-hidden"
      data-agent-hidden
      ref={frame}
      // The rows' height from the first render: set after it, every note is laid out twice as the roll opens.
      style={rowsStyle(notesRows.state().rowHeight)}
    >
      <Timeline
        className="h-full rounded-none border-0"
        {...timeline}
        {...zoom.timeline}
        onRangeChange={shown.onRangeChange}
        reveal={shown.reveal}
        source={position}
        // The keys step by the notes' step at every zoom.
        step={notes.spec.step}
      >
        <PianoRoll
          {...pianoRoll}
          {...roll}
          {...heard}
          className="h-full rounded-none border-0"
        >
          <PianoRollViewport>
            {top}
            <PianoRollStrip className="flex-1" lead={<PianoRollKeys />}>
              <PianoRollGrid
                accentStep={BEATS_PER_BAR}
                aria-label="Notes"
                gridStep={zoom.state.lines}
              >
                {grid}
                {position ? <TimelinePlayhead /> : null}
              </PianoRollGrid>
            </PianoRollStrip>
            {lanes.length > 0 ? (
              <PianoRollLanes>
                {lanes.map((level) => (
                  <PianoRollStrip
                    className="border-t"
                    key={level}
                    lead={<PianoRollVelocityScale level={level} />}
                  >
                    <PianoRollVelocity
                      accentStep={BEATS_PER_BAR}
                      gridStep={zoom.state.lines}
                      level={level}
                    />
                  </PianoRollStrip>
                ))}
              </PianoRollLanes>
            ) : null}
          </PianoRollViewport>
        </PianoRoll>
      </Timeline>
    </div>
  );
}
