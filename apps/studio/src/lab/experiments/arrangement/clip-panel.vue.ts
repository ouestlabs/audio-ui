import { glyphs } from "@audio-ui/icons";
import { iconVNode } from "@audio-ui/icons/vue";
import { h, onScopeDispose, ref, type VNode } from "vue";
import { PianoRoll } from "@/components/audio-ui/piano-roll/vue";
import { Timeline } from "@/components/audio-ui/timeline/vue";
import { Waveform } from "@/components/audio-ui/waveform/vue";
import type { ClipEditor } from "@/lab/experiments/arrangement/clip-editor";
import {
  CLIP_EDGE_LABELS,
  clipNotesWear,
  clipSoundWear,
  editorPropsOf,
  placeIn,
} from "@/lab/experiments/arrangement/clip-sound";
import {
  editorControlVue,
  editorFootVue,
  wear,
} from "@/lab/experiments/transport/transport.picture";
import {
  CLIP_DETAIL_CLASS,
  CLIP_LOOP_CLASS,
  CLIP_LOOP_LABELS,
  CLIP_LOOP_REGION,
  CLIP_PANEL_BAR_CLASS,
  CLIP_PANEL_BODY_CLASS,
  CLIP_PANEL_BODY_ID,
  CLIP_PANEL_CLASS,
  CLIP_PANEL_HEAD_CLASS,
  CLIP_PANEL_MESSAGE_CLASS,
  CLIP_REGION,
  CLIP_SHADE_CLASS,
  CLIP_TITLE_CLASS,
  CLIP_TOOLS_CLASS,
  clipNotesShown,
  clipPanelOf,
  clipPositionOf,
  clipShadeStyles,
  loopClipShown,
  loopFromRegion,
  seekInClip,
  trimFromRegion,
} from "@/models/arrangement/clip-panel";
import type { ClipView } from "@/models/clip-view";
import type { Clips } from "@/models/clips";
import { bindNoteTools } from "@/models/note-editor/bar";
import { bindNoteRows } from "@/models/note-editor/rows";
import type { Sequence } from "@/models/sequence";
import type { Sources } from "@/models/sources";
import type { Transport } from "@/models/transport";
import { useSequence } from "@/models/vue";

/** A bar is four beats: the grid is firmer there. */
const BEATS_PER_BAR = 4;

/** What the clip view is made of. */
interface Models {
  clips: Clips;
  clipView: ClipView;
  editor: ClipEditor;
  sequence: Sequence;
  sources: Sources;
  transport: Transport;
}

/**
 * An audio clip's sound, edited as the transport's is: its source's waveform
 * with every tool but the markers and the take, the transport's playhead in
 * it, and the stretch the clip plays, whose edges trim it.
 */
function soundOf(models: Models, position: ReturnType<typeof clipPositionOf>) {
  const { clipView, editor, sequence, sources, transport } = models;
  const sound = editor.sound();
  if (!sound) {
    return null;
  }
  const place = placeIn(clipView, editor);
  const edge = (side: "end" | "start") =>
    h(Waveform.RegionHandle, {
      "aria-label": CLIP_EDGE_LABELS[side],
      class: clipSoundWear.handle,
      edge: side,
      getAriaValueText: place,
      region: CLIP_REGION,
    });
  const braceEdge = (side: "end" | "start") =>
    h(Waveform.RegionHandle, {
      "aria-label": CLIP_LOOP_LABELS[side],
      class: clipSoundWear.braceEdge,
      edge: side,
      getAriaValueText: place,
      region: CLIP_LOOP_REGION,
    });
  // While the clip loops, its brace in place of the stretch it plays.
  const region = sound.loop
    ? h(
        Waveform.Region,
        {
          class: clipSoundWear.brace,
          region: CLIP_LOOP_REGION,
          value: sound.loop,
        },
        { default: () => [braceEdge("start"), braceEdge("end")] }
      )
    : h(
        Waveform.Region,
        {
          class: clipSoundWear.region,
          region: CLIP_REGION,
          value: sound.window,
        },
        { default: () => [edge("start"), edge("end")] }
      );
  return h(
    Waveform.Root,
    {
      ...editorPropsOf(editor),
      channels: sound.channels,
      class: wear.root,
      cues: sound.cues,
      duration: sound.duration,
      gainLine: sound.gainLine,
      guides: editor.guides.get(),
      largeStep: sound.steps.large,
      notes: editor.notes(),
      onRegionChange: (
        value: readonly [number, number],
        details: { reason?: string; region?: string }
      ) =>
        details.region === CLIP_LOOP_REGION
          ? loopFromRegion(clipView, sources, value, details)
          : trimFromRegion(clipView, sources, value, details),
      onRegionCommitted: sequence.end,
      onValueChange: (value: number, details: { reason?: string }) =>
        seekInClip(clipView, transport, sources, value, details),
      pauses: sound.pauses,
      source: position,
      step: sound.steps.small,
    },
    {
      default: () => [
        h(
          Waveform.Control,
          {
            "aria-label": sound.label,
            class: wear.control,
            getAriaValueText: place,
          },
          {
            default: () => [...editorControlVue(false), region],
          }
        ),
        ...editorFootVue(),
      ],
    }
  );
}

/** What a clip's notes show of the clip: the stretch it loops while it loops, else the stretch of its source it plays. */
interface Band {
  loop: readonly [number, number] | undefined;
  window: readonly [number, number] | undefined;
}

/** The lane over a clip's notes, for the strip over the roll's grid, as in React and on the web: its brace while it loops, else its region, whose edges trim it, a step of the notes long at least. */
function bandLane(band: Band, value: readonly [number, number], step: number) {
  const looping = band.loop !== undefined;
  const region = looping ? CLIP_LOOP_REGION : CLIP_REGION;
  const labels = looping ? CLIP_LOOP_LABELS : CLIP_EDGE_LABELS;
  const edge = (side: "end" | "start") =>
    h(Timeline.RegionHandle, {
      "aria-label": labels[side],
      class: clipNotesWear.braceEdge,
      edge: side,
      region,
    });
  return h(
    Timeline.Lane,
    {
      "aria-label": looping ? "Clip loop" : "Clip",
      class: clipNotesWear.braceLane,
      // The brace and the region are two lanes, each made anew in its turn.
      key: region,
    },
    {
      default: () => [
        h(
          Timeline.Region,
          {
            class: looping ? clipNotesWear.brace : clipNotesWear.trim,
            minLength: step,
            region,
            value,
          },
          {
            default: () => [
              h("span", {
                "aria-hidden": "true",
                class: clipNotesWear.braceExtent,
                "data-slot": "timeline-region-extent",
              }),
              edge("start"),
              edge("end"),
            ],
          }
        ),
      ],
    }
  );
}

/** What the clip does not play, shaded over its notes, as in React and on the web: before and after what it plays. */
function shadesOver(played: readonly [number, number] | undefined) {
  if (!played) {
    return [];
  }
  const style = clipShadeStyles(played);
  return (["before", "after"] as const).map((side) =>
    h("div", {
      "aria-hidden": "true",
      class: CLIP_SHADE_CLASS,
      "data-clip-shade": side,
      style: style[side],
    })
  );
}

/**
 * A MIDI clip's notes in the piano roll, in a timeline over its source as
 * the React roll: zoomed and scrolled in its viewport, the grid following
 * the zoom and firmer each bar, the transport's playhead across the notes,
 * and over them, its brace while the clip loops, else its region, whose
 * edges trim it, what it does not play shaded.
 */
function notesRoll(
  models: Models,
  roll: Record<string, unknown>,
  band: Band,
  position: ReturnType<typeof clipPositionOf>
) {
  const { clipView, sequence, sources } = models;
  const { notes, notesAxis: axis, notesView, tools } = clipView;
  const { step } = notes.spec;
  const state = axis.state();
  const snapStep = axis.snapStep(step);
  const { lanes } = tools.get();
  const played = band.loop ?? band.window;
  return h(
    Timeline.Root,
    {
      class: clipNotesWear.root,
      duration: notes.length(),
      maxZoom: axis.maxZoom,
      minZoom: state.fit,
      onRangeChange: (range: readonly [number, number]) =>
        notesView.report(range),
      onRegionChange: (
        value: readonly [number, number],
        details: { reason?: string; region?: string }
      ) =>
        details.region === CLIP_REGION
          ? trimFromRegion(clipView, sources, value, details)
          : loopFromRegion(clipView, sources, value, details),
      onRegionCommitted: sequence.end,
      onZoomChange: (zoom: number) => axis.zoomTo(zoom),
      reveal: notesView.asked(),
      snapStep,
      source: position,
      // The keys step by the notes' step at every zoom.
      step,
      zoom: state.zoom,
    },
    {
      default: () => [
        h(
          PianoRoll,
          {
            ...roll,
            // Draw or select, the rows folded, the scale lit and the lanes shown, as in React and on the web.
            ...tools.roll(),
            chance: lanes.includes("chance"),
            class: "h-full rounded-none border-0",
            gridLines: { accent: BEATS_PER_BAR, step: state.lines },
            // A key pressed, a note drawn or moved is heard while the tools preview, as in React and on the web.
            onNoteOff: (pitch: number) => clipView.audition(pitch, 0),
            onNoteOn: (pitch: number, details: { velocity: number }) =>
              clipView.audition(pitch, details.velocity),
            snapStep,
            source: position,
            step,
            velocity: lanes.includes("velocity"),
            viewport: true,
            zoom: state.zoom,
          },
          {
            grid: () => [
              ...shadesOver(played),
              h(Timeline.Playhead, { class: clipNotesWear.playhead }),
            ],
            top: () => (played ? [bandLane(band, played, step)] : []),
          }
        ),
      ],
    }
  );
}

/**
 * The clip view under the arrangement, in Vue: its bar, which opens and
 * closes it, and once open the clip shown's notes in the Vue piano roll,
 * made anew for each clip, or its sound, edited. Call it in a component's setup; it
 * returns what to draw.
 */
export function useClipPanel(models: Models) {
  const { clips, clipView, editor, sequence, sources, transport } = models;
  const position = clipPositionOf(clipView, transport, sources);
  // A change of the clip, its name or its source draws it again.
  const version = ref(0);
  const bump = () => {
    version.value += 1;
  };
  const notes = useSequence(clipView.notes);
  let rolled: HTMLElement | null = null;
  let unbindRows: (() => void) | undefined;
  /** The axis follows the roll's frame's width, as in React. */
  const measure = new ResizeObserver(() => {
    if (rolled?.isConnected) {
      clipView.notesAxis.measure(rolled.clientWidth);
    }
  });
  /** The roll's frame, once drawn for a clip: measured, its rows bound, opened on its notes. */
  const opened = (element: unknown) => {
    const next = element as HTMLElement | null;
    if (next && next !== rolled) {
      rolled = next;
      measure.disconnect();
      measure.observe(next);
      clipView.notesAxis.measure(next.clientWidth);
      unbindRows?.();
      unbindRows = bindNoteRows(next, clipView.notes, clipView.notesRows);
    }
  };
  let toolsPanel: HTMLElement | null = null;
  let unbindTools: (() => void) | undefined;
  /** The panel, once drawn: the tools of the notes in its bar, and B, as in React and on the web. */
  const panelDrawn = (element: unknown) => {
    const next = element as HTMLElement | null;
    if (next && next !== toolsPanel) {
      toolsPanel = next;
      unbindTools?.();
      unbindTools = bindNoteTools(next, clipView, () =>
        clipNotesShown(clipView, sources)
      );
    }
  };
  const stops = [
    clipView.subscribe(bump),
    clipView.notesAxis.subscribe(bump),
    clipView.notesView.subscribe(bump),
    clipView.tools.subscribe(bump),
    editor.subscribe(bump),
    editor.guides.subscribe(bump),
    sequence.subscribe(bump),
    sources.subscribe(bump),
  ];
  onScopeDispose(() => {
    unbindTools?.();
    unbindRows?.();
    measure.disconnect();
    for (const stop of stops) {
      stop();
    }
  });

  return () => {
    // Read, so a change draws again.
    const drawn = version.value;
    const said = clipPanelOf(clipView, sources);
    const clip = clipView.shown()?.id;
    let body: VNode | null = null;
    let shown: VNode | null = h(
      "p",
      { class: CLIP_PANEL_MESSAGE_CLASS },
      said.message
    );
    if (said.sound) {
      shown = soundOf(models, position);
    }
    if (said.open) {
      body = h(
        "div",
        { class: CLIP_PANEL_BODY_CLASS, id: CLIP_PANEL_BODY_ID },
        [
          said.notes && clip
            ? h(
                "div",
                {
                  class: "h-full w-full overflow-hidden",
                  "data-agent-hidden": "",
                  key: clip,
                  ref: opened,
                },
                [
                  notesRoll(
                    models,
                    notes.value.pianoRoll ?? {},
                    { loop: said.loop, window: said.window },
                    position
                  ),
                ]
              )
            : shown,
        ]
      );
    }
    return h(
      "div",
      {
        class: CLIP_PANEL_CLASS,
        "data-clip-view": "",
        "data-draw": drawn,
        "data-open": said.open ? "" : undefined,
        ref: panelDrawn,
      },
      [
        h("div", { class: CLIP_PANEL_HEAD_CLASS }, [
          h(
            "button",
            {
              "aria-controls": said.open ? CLIP_PANEL_BODY_ID : undefined,
              "aria-expanded": String(said.open),
              class: CLIP_PANEL_BAR_CLASS,
              "data-agent-hidden": "",
              "data-clip-view-action": "toggle",
              type: "button",
            },
            [
              iconVNode(glyphs.chevron, { class: "size-4 shrink-0" }),
              h("span", { class: CLIP_TITLE_CLASS }, said.title),
              h("span", { class: CLIP_DETAIL_CLASS }, said.detail),
            ]
          ),
          h("div", {
            class: CLIP_TOOLS_CLASS,
            "data-note-tools": "",
            hidden: !(said.open && said.notes),
          }),
          h(
            "button",
            {
              "aria-label": "Loop clip",
              "aria-pressed": String(said.looped === true),
              class: CLIP_LOOP_CLASS,
              "data-agent-hidden": "",
              "data-clip-view-action": "loop",
              disabled: said.looped === undefined,
              onClick: () => loopClipShown(clipView, clips),
              type: "button",
            },
            [iconVNode(glyphs.loop, { class: "size-4 shrink-0" }), "Loop"]
          ),
        ]),
        body,
      ]
    );
  };
}
