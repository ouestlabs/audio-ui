// The roll's keys are a piano.
import "@/components/audio-ui/piano/element";
import "@/components/audio-ui/piano-roll/element";
import "@/components/audio-ui/timeline/web";
import type { PositionSource } from "@/components/audio-ui/timeline/core";
import { timelineParts } from "@/components/audio-ui/timeline-parts";
import type { NoteEditor } from "@/lib/models/note-editor";
import { bindNoteRows } from "@/lib/models/note-editor/rows";
import { bindSequence, bindTimeAxis } from "@/lib/models/web";
import { cn } from "@/lib/utils";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** What the details of an event of the roll or of its timeline hold. */
const detailOf = (event: Event) =>
  event instanceof CustomEvent
    ? (event.detail as {
        reason?: string;
        region?: string;
        value: unknown;
        velocity?: number;
      })
    : undefined;

/**
 * An editor's notes as `audio-ui-piano-roll` in an `audio-ui-timeline`, as
 * the React roll: over the notes' length, zoomed and scrolled in its
 * viewport, the grid following the zoom and firmer each bar, the rows as
 * tall as the editor says and opened on the notes, under them the lanes its
 * tools show, and a key pressed, a note drawn or moved auditioned. `extras`
 * go in the roll, each in its slot (`top` over the notes, `grid` on the
 * grid); with a `position`, the transport's playhead crosses the notes.
 * Returns the frame it is in, and how to take it away.
 */
export function noteRoll(
  editor: NoteEditor,
  options: {
    extras?: readonly Element[];
    /** A region over the notes moved: its stretch, in beats, and which region it is. */
    onRegionChange?: (
      value: readonly [number, number],
      details: { reason?: string; region?: string }
    ) => void;
    /** A drag of a region over the notes ended. */
    onRegionCommit?: () => void;
    /** Where the transport is in the notes, in beats: a playhead crosses them there. */
    position?: PositionSource;
  } = {}
) {
  const { notes, notesAxis: axis, notesRows, notesView, tools } = editor;
  const { step } = notes.spec;
  const { position } = options;
  const roll = document.createElement("audio-ui-piano-roll");
  roll.className = "h-full rounded-none border-0";
  roll.setAttribute("viewport", "");
  roll.append(...(options.extras ?? []));
  if (position) {
    const playhead = document.createElement("audio-ui-timeline-playhead");
    playhead.className = timelineParts["timeline-playhead"];
    playhead.setAttribute("slot", "grid");
    roll.append(playhead);
  }
  const timeline = document.createElement("audio-ui-timeline");
  timeline.className = cn(
    timelineParts.timeline,
    "h-full rounded-none border-0"
  );
  timeline.setAttribute("data-slot", "timeline-root");
  timeline.append(roll);
  const frame = document.createElement("div");
  frame.className = "h-full w-full overflow-hidden";
  frame.setAttribute("data-agent-hidden", "");
  frame.append(timeline);
  timeline.addEventListener("regionchange", (event) => {
    const detail = detailOf(event);
    if (detail) {
      options.onRegionChange?.(
        detail.value as readonly [number, number],
        detail
      );
    }
  });
  timeline.addEventListener("regioncommit", () => options.onRegionCommit?.());
  timeline.addEventListener("rangechange", (event) => {
    const detail = detailOf(event);
    if (detail) {
      notesView.report(detail.value as readonly [number, number]);
    }
  });
  // A key pressed, a note drawn or moved is heard while the tools preview, as in React and Vue.
  roll.addEventListener("noteon", (event) => {
    const detail = detailOf(event);
    if (detail) {
      editor.audition(detail.value as number, detail.velocity ?? 1);
    }
  });
  roll.addEventListener("noteoff", (event) => {
    const detail = detailOf(event);
    if (detail) {
      editor.audition(detail.value as number, 0);
    }
  });
  const unbindSequence = bindSequence(roll, notes);
  const unbindAxis = bindTimeAxis(timeline, axis, step);
  const unbindRows = bindNoteRows(frame, notes, notesRows);
  /** The zoom, the grid, the window asked for and the tools, on the timeline and on the roll. */
  const follow = () => {
    const state = axis.state();
    const { lanes } = tools.get();
    Object.assign(timeline, {
      duration: notes.length(),
      reveal: notesView.asked(),
      source: position,
      // The keys step by the notes' step at every zoom, as in React and Vue.
      step,
    });
    Object.assign(roll, {
      // Draw or select, the rows folded and the scale lit, as in React and Vue.
      ...tools.roll(),
      snapStep: axis.snapStep(step),
      source: position,
      step,
      zoom: state.zoom,
    });
    roll.toggleAttribute("velocity", lanes.includes("velocity"));
    roll.toggleAttribute("chance", lanes.includes("chance"));
    roll.setAttribute("accent-step", String(BEATS_PER_BAR));
    roll.setAttribute("grid-step", String(state.lines));
  };
  follow();
  const stops = [
    axis.subscribe(follow),
    notesView.subscribe(follow),
    notes.subscribe(follow),
    tools.subscribe(follow),
  ];
  return {
    element: frame,
    remove: () => {
      for (const stop of stops) {
        stop();
      }
      unbindSequence();
      unbindAxis();
      unbindRows();
      frame.remove();
    },
  };
}
