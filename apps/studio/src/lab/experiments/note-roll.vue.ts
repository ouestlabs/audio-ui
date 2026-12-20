import { h, onScopeDispose, shallowRef, type VNode } from "vue";
import { PianoRoll } from "@/components/audio-ui/piano-roll/PianoRoll";
import type { PositionSource } from "@/components/audio-ui/timeline/core";
import { Timeline } from "@/components/audio-ui/timeline/vue";
import { timelineParts } from "@/components/audio-ui/timeline-parts";
import type { NoteEditor } from "@/lib/models/note-editor";
import { bindNoteRows } from "@/lib/models/note-editor/rows";
import { useSequence } from "@/lib/models/vue";
import { cn } from "@/lib/utils";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** What a region over the notes reports as an edge moves: its stretch, in beats, and which region it is. */
type RegionChange = (
  value: readonly [number, number],
  details: { reason?: string; region?: string }
) => void;

/**
 * An editor's notes in the Vue piano roll, as the React roll: in a timeline
 * over the notes' length, zoomed and scrolled in its viewport, the grid
 * following the zoom and firmer each bar, the rows as tall as the editor
 * says and opened on the notes, under them the lanes its tools show, and a
 * key pressed, a note drawn or moved auditioned. Call it in a component's
 * setup; it returns how to draw the roll: `top` over the notes, `grid` on
 * the grid besides them, with a `position` the transport's playhead across
 * them, and what the regions over them report.
 */
export function useNoteRoll(editor: NoteEditor) {
  const { notes, notesAxis: axis, notesRows, notesView, tools } = editor;
  const sequence = useSequence(notes);
  /** What the roll draws besides the notes: the zoom, the window asked for and the tools. */
  const read = () => ({
    asked: notesView.asked(),
    state: axis.state(),
    tools: tools.get(),
  });
  const now = shallowRef(read());
  const follow = () => {
    now.value = read();
  };
  let framed: HTMLElement | null = null;
  let unbindRows: (() => void) | undefined;
  /** The axis follows the frame's width, as in React. */
  const measure = new ResizeObserver(() => {
    if (framed?.isConnected) {
      axis.measure(framed.clientWidth);
    }
  });
  /** The frame, once drawn: measured, its rows bound, opened on the notes. */
  const opened = (element: unknown) => {
    const next = element as HTMLElement | null;
    if (next && next !== framed) {
      framed = next;
      measure.disconnect();
      measure.observe(next);
      axis.measure(next.clientWidth);
      unbindRows?.();
      unbindRows = bindNoteRows(next, notes, notesRows);
    }
  };
  const stops = [
    axis.subscribe(follow),
    notesView.subscribe(follow),
    tools.subscribe(follow),
  ];
  onScopeDispose(() => {
    unbindRows?.();
    measure.disconnect();
    for (const stop of stops) {
      stop();
    }
  });

  return (
    options: {
      /** What the grid shows besides the notes: a clip's shades. */
      grid?: VNode[];
      /** A frame of its own for each: the clip shown. */
      key?: string;
      onRegionChange?: RegionChange;
      onRegionCommitted?: () => void;
      /** Where the transport is in the notes, in beats: a playhead crosses them there. */
      position?: PositionSource;
      /** Lanes over the notes: a clip's brace or its region. */
      top?: VNode[];
    } = {}
  ) => {
    const { asked, state } = now.value;
    const { step } = notes.spec;
    const snapStep = axis.snapStep(step);
    const { lanes } = now.value.tools;
    const { position } = options;
    return h(
      "div",
      {
        class: "h-full w-full overflow-hidden",
        "data-agent-hidden": "",
        key: options.key,
        ref: opened,
      },
      [
        h(
          Timeline.Root,
          {
            class: cn(timelineParts.timeline, "h-full rounded-none border-0"),
            duration: notes.length(),
            maxZoom: axis.maxZoom,
            minZoom: state.fit,
            onRangeChange: (range: readonly [number, number]) =>
              notesView.report(range),
            onRegionChange: options.onRegionChange,
            onRegionCommitted: options.onRegionCommitted,
            onZoomChange: (zoom: number) => axis.zoomTo(zoom),
            reveal: asked,
            snapStep,
            source: position,
            // The keys step by the notes' step at every zoom, as in React and on the web.
            step,
            zoom: state.zoom,
          },
          {
            default: () => [
              h(
                PianoRoll,
                {
                  ...(sequence.value.pianoRoll ?? {}),
                  // Draw or select, the rows folded, the scale lit and the lanes shown, as in React and on the web.
                  ...tools.roll(),
                  chance: lanes.includes("chance"),
                  class: "h-full rounded-none border-0",
                  accentStep: BEATS_PER_BAR,
                  gridStep: state.lines,
                  // A key pressed, a note drawn or moved is heard while the tools preview, as in React and on the web.
                  onNoteOff: (pitch: number) => editor.audition(pitch, 0),
                  onNoteOn: (pitch: number, details: { velocity: number }) =>
                    editor.audition(pitch, details.velocity),
                  snapStep,
                  source: position,
                  step,
                  velocity: lanes.includes("velocity"),
                  viewport: true,
                  zoom: state.zoom,
                },
                {
                  grid: () => [
                    ...(options.grid ?? []),
                    ...(position
                      ? [
                          h(Timeline.Playhead, {
                            class: timelineParts["timeline-playhead"],
                          }),
                        ]
                      : []),
                  ],
                  top: () => options.top ?? [],
                }
              ),
            ],
          }
        ),
      ]
    );
  };
}
