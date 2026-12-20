import { type Glyph, glyphs } from "@audio-ui/icons";
import { iconVNode } from "@audio-ui/icons/vue";
import { createApp, defineComponent, h, onBeforeUnmount, ref } from "vue";
import { ParameterField } from "@/components/audio-ui/parameter-field/vue";
import { timelineParts } from "@/lab/look/timeline";
import { Timeline } from "@/components/audio-ui/timeline/vue";
import { Transport as TransportView } from "@/components/audio-ui/transport/vue";
import { toggleVariants } from "@/components/ui/toggle";
import {
  COLUMN_CLASS,
  FRAME_CLASS,
  HEADER_CLASS,
} from "@/lab/experiments/arrangement/arrangement.model";
import type { ClipEditor } from "@/lib/clip-editor";
import { useClipPanel } from "@/lab/experiments/arrangement/clip-panel.vue";
import { transportOptionsOf } from "@/lib/models/arrangement/transport-options";
import { cn } from "@/lib/utils";
import { createArrangementHandlers } from "@/lib/models/arrangement";
import {
  AUTOMATION_HEADER_CLASS,
  AUTOMATION_LANE_CLASS,
  AUTOMATION_NAME_CLASS,
  AUTOMATION_REENABLE_CLASS,
  AUTOMATION_ROW_CLASS,
  AUTOMATION_TOGGLE_CLASS,
  AUTOMATION_VALUE_CLASS,
  automationAfter,
  automationToggle,
  bindAutomation,
} from "@/lib/models/arrangement/automation-lane";
import {
  bindClipContent,
  CLIP_CONTENT_CLASS,
  CLIP_TURNS_CLASS,
} from "@/lib/models/arrangement/clip-content";
import { snapPointsOf } from "@/lib/models/clips/clip-drag";
import { bindClips } from "@/lib/models/arrangement/clip-gestures";
import {
  CLIP_LOOK_CLASS,
  clipLook,
  reachesOf,
} from "@/lib/models/arrangement/clip-look";
import { bindClipView } from "@/lib/models/arrangement/clip-panel";
import {
  HEAD_CORNER_CLASS,
  LOOP_CLASS,
  LOOP_OFF_CLASS,
  METER_START_CLASS,
  nameField,
} from "@/lib/models/arrangement/gestures";
import { bindGrid } from "@/lib/models/arrangement/grid-menu";
import { bindLocators } from "@/lib/models/arrangement/locators";
import { bindMeterLane } from "@/lib/models/arrangement/meter-lane";
import {
  bindRecordingTake,
  whenRecordingChanges,
} from "@/lib/models/arrangement/recording-take";
import { bindSelection } from "@/lib/models/arrangement/selection-gestures";
import {
  AUDITION_CLASS,
  auditionToggle,
  bindTakes,
  TAKE_HEADER_CLASS,
  TAKE_NAME_CLASS,
  TAKE_ROW_CLASS,
  TAKES_TOGGLE_CLASS,
  takesToggle,
} from "@/lib/models/arrangement/take-gestures";
import {
  bindTracks,
  clipColorOn,
  FOLD_CLASS,
  headerSwitches,
  rowClass,
  rowHeight,
  TRACK_HEADER_CLASS,
  TRACK_NAME_CLASS,
  trackKindLabel,
  trackLook,
  UNDER_TRACKS_CLASS,
} from "@/lib/models/arrangement/track-gestures";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/lib/models/arrangement/transport-keys";
import { bindViewKeys } from "@/lib/models/arrangement/view-keys";
import type { Automation, AutomationLane } from "@/lib/models/automation";
import type { TimeAxis } from "@/lib/models/axis";
import type { ClipView } from "@/lib/models/clip-view";
import type { Clips } from "@/lib/models/clips";
import { dragStep } from "@/lib/models/gesture";
import type { GridModel } from "@/lib/models/grid";
import type { Markers } from "@/lib/models/markers";
import type { Meter } from "@/lib/models/meter";
import { type Parameter, typedNumber } from "@/lib/models/parameter";
import type { Recording } from "@/lib/models/recording";
import type { Selection } from "@/lib/models/selection";
import { type Sequence, tracksOf } from "@/lib/models/sequence";
import type { Sources } from "@/lib/models/sources";
import type { Takes } from "@/lib/models/takes";
import type { TimeCommands } from "@/lib/models/time-commands";
import {
  playedLane,
  type Take,
  TRACK_HEIGHT,
  type Track,
  type Tracks,
  takeLabel,
} from "@/lib/models/tracks";
import type { LoopModel, Transport } from "@/lib/models/transport";
import type { View } from "@/lib/models/view";

/** What the arrangement wears: the timeline's parts, and what the arrangement sets over them, as the React one. */
const wear = {
  clip: timelineParts["timeline-clip"],
  clipFade: timelineParts["timeline-clip-fade"],
  clipFadeHandle: timelineParts["timeline-clip-fade-handle"],
  clipHandle: timelineParts["timeline-clip-handle"],
  clipHeader: timelineParts["timeline-clip-header"],
  clipTitle: timelineParts["timeline-clip-title"],
  lane: cn(timelineParts["timeline-lane"], "h-auto flex-1 border-b-0"),
  mark: timelineParts["timeline-mark"],
  markMovable:
    "pointer-events-auto z-10 cursor-ew-resize border-s-2 border-foreground pe-1.5 font-medium outline-none focus-visible:bg-accent",
  playhead: timelineParts["timeline-playhead"],
  region: timelineParts["timeline-region"],
  regionHandle: timelineParts["timeline-region-handle"],
  resize: timelineParts["timeline-track-resize-handle"],
  root: cn(
    timelineParts.timeline,
    "h-full overflow-hidden rounded-none border-0"
  ),
  ruler: cn(timelineParts["timeline-ruler"], "h-5 border-b-0"),
  scrollbar: cn(timelineParts["timeline-scrollbar"], "min-w-0 flex-1"),
  scrollThumb: timelineParts["timeline-scroll-thumb"],
  ticks: timelineParts["timeline-ticks"],
  trackHeader: cn(timelineParts["timeline-track-header"], TRACK_HEADER_CLASS),
  trackHeaderBase: timelineParts["timeline-track-header"],
  trackScrollbar: timelineParts["timeline-track-scrollbar"],
  viewport: cn(
    timelineParts["timeline-viewport"],
    "scrollbar-none flex flex-1 flex-col [&::-webkit-scrollbar]:hidden"
  ),
};

/** A line every `step` units, from the lane's own unit so it follows the zoom. */
const gridLines = (step: number) => ({
  backgroundImage:
    "repeating-linear-gradient(to right, var(--timeline-grid-color) 0 1px, transparent 1px 100%)",
  backgroundSize: `calc(var(--timeline-unit) * ${step}) 100%`,
});

type Details = { cancel: () => void; reason: string; source?: string };

/** A parameter's field in the transport bar: a drag is one change, committed at its end, and a double click on its name returns it to its default. */
const fieldOf = (parameter: Parameter) => {
  const descriptor = parameter.descriptor as {
    default: number;
    max: number;
    min: number;
    step: number;
    unit?: string;
  };
  const origin = ({ reason, source }: Details) => ({ reason, source });
  return h("div", { class: "w-44" }, [
    h(ParameterField, {
      defaultValue: descriptor.default,
      label: parameter.label,
      locale: parameter.locale,
      max: descriptor.max,
      min: descriptor.min,
      onValueChange: (next: number, details: unknown) => {
        const made = details as Details;
        const told = origin(made);
        if (!dragStep(parameter, told, () => parameter.set(next, told)).ok) {
          made.cancel();
        }
      },
      onValueCommit: () => parameter.end(),
      parse: (text: string) => typedNumber(parameter, text),
      step: descriptor.step,
      unit: descriptor.unit,
      value: parameter.get() as number,
    }),
  ]);
};

/**
 * The arrangement in Vue: the head (loop, ruler, markers), a row for each
 * track with its clips, and the navigator, drawn as the React one is and moved
 * through the same handlers, so the agent, Undo and the guard see the same
 * changes. Returns how to take it away.
 */
export function mountArrangementVue(
  into: Element,
  models: {
    automation: Automation;
    axis: TimeAxis;
    clipView: ClipView;
    editor: ClipEditor;
    loop: LoopModel;
    recording: Recording;
    markers: Markers;
    meter: Meter;
    clips: Clips;
    grid: GridModel;
    selected: Selection;
    sequence: Sequence;
    sources: Sources;
    takes: Takes;
    time: TimeCommands;
    tracks: Tracks;
    transport: Transport;
    view: View;
    /** The main volume, beside the tempo. */
    volume: Parameter;
  }
) {
  const {
    automation,
    axis,
    clipView,
    editor,
    loop: edges,
    recording,
    markers,
    meter,
    clips,
    grid,
    selected,
    sequence,
    sources,
    takes,
    time,
    tracks: own,
    transport,
    view,
    volume,
  } = models;
  const on = createArrangementHandlers({
    automation,
    clipKind: sources.kindOf,
    loop: edges,
    markers,
    sequence,
    takes,
    tracks: own,
    transport,
  });
  const bar = transportOptionsOf(transport, meter, recording);
  const app = createApp(
    defineComponent(() => {
      // Any model's change draws again: what is drawn is read from the models.
      const version = ref(0);
      const bump = () => {
        version.value += 1;
      };
      const frame = ref<HTMLElement | null>(null);
      const naming = ref<string | null>(null);
      const clipPanel = useClipPanel({
        clips,
        clipView,
        editor,
        sequence,
        sources,
        transport,
      });
      const stops = [
        sequence.subscribe(bump),
        markers.subscribe(bump),
        meter.subscribe(bump),
        transport.subscribe(bump),
        volume.subscribe(bump),
        view.subscribe(bump),
        axis.subscribe(bump),
        own.subscribe(bump),
        // A drag carrying points onto a lane its track does not show: drawn while it goes on.
        automation.subscribe((change) => {
          if (change.reason === "carry") {
            bump();
          }
        }),
        whenRecordingChanges(recording, bump),
      ];
      const observer = new ResizeObserver(() => {
        if (frame.value) {
          axis.measure(frame.value.clientWidth);
        }
      });
      let unbindMeter: (() => void) | undefined;
      // The meter's changes and the start's signature and tempo are drawn by their binding, once, in the elements Vue leaves empty.
      const meterHosts: { lane?: HTMLElement; start?: HTMLElement } = {};
      const bindMeter = () => {
        if (meterHosts.lane && meterHosts.start && !unbindMeter) {
          unbindMeter = bindMeterLane(
            meterHosts.lane,
            { meter, transport },
            { step: () => axis.snapStep(sequence.spec.step) },
            meterHosts.start
          );
          stops.push(unbindMeter);
        }
      };
      const meterLane = (element: unknown) => {
        meterHosts.lane = (element as HTMLElement | null) ?? meterHosts.lane;
        bindMeter();
      };
      const meterStart = (element: unknown) => {
        meterHosts.start = (element as HTMLElement | null) ?? meterHosts.start;
        bindMeter();
      };
      const watch = (element: unknown) => {
        const next = element as HTMLElement | null;
        if (next && next !== frame.value) {
          frame.value = next;
          stops.push(
            bindLocators(next, markers, transport),
            bindViewKeys(next, view),
            bindGrid(next, grid, axis, automation),
            bindClips(next, {
              clips,
              kinds: { clip: sources.kindOf, lane: own.kindOf },
              selection: selected,
              sequence,
              time,
            }),
            bindTracks(next, {
              automation,
              selection: selected,
              sequence,
              takes,
              tracks: own,
            }),
            bindTakes(
              next,
              {
                automation,
                selection: selected,
                sequence,
                takes,
                tracks: own,
              },
              {
                nameOf: meter.nameOf,
                step: () => axis.snapStep(sequence.spec.step),
              }
            ),
            bindClipContent(next, {
              sequence,
              sources,
              tracks: own,
              view,
            }),
            bindRecordingTake(next, recording),
            bindTransportKeys(next, { meter, recording, transport }),
            // Over the arrangement and the clip view beside it.
            bindClipView(next.parentElement ?? next, clipView),
            bindAutomation(
              next,
              { automation, selection: selected, tracks: own, transport },
              {
                nameOf: meter.nameOf,
                step: () => axis.snapStep(sequence.spec.step),
              }
            ),
            bindSelection(
              next,
              { meter, selection: selected },
              {
                points: () => snapPointsOf(sequence, markers),
                step: () => axis.snapStep(sequence.spec.step),
              }
            ).stop
          );
          observer.observe(next);
          axis.measure(next.clientWidth);
        }
      };
      onBeforeUnmount(() => {
        observer.disconnect();
        for (const stop of stops) {
          stop();
        }
      });

      /** A glyph of the headers. */
      const glyph = (drawn: Glyph) =>
        iconVNode(drawn, { class: "size-4 shrink-0" });

      /** The button that shows and hides a track's take lanes, while it has some: `bindTakes` presses it. */
      const takesButton = (state: Track) => {
        const toggle = takesToggle(state);
        return toggle
          ? [
              h(
                "button",
                {
                  "aria-expanded": String(toggle.expanded),
                  "aria-label": toggle.label,
                  class: cn(
                    toggleVariants({ size: "sm", variant: "ghost" }),
                    TAKES_TOGGLE_CLASS
                  ),
                  "data-slot": "toggle",
                  "data-take-action": "toggle",
                  key: "takes",
                  type: "button",
                },
                [glyph(glyphs.takes)]
              ),
            ]
          : [];
      };

      /** The button that shows and hides a track's automation lanes: `bindAutomation` presses it. */
      const automationButton = (state: Track) => {
        const toggle = automationToggle(state);
        return h(
          "button",
          {
            "aria-expanded": String(toggle.expanded),
            "aria-label": toggle.label,
            class: cn(
              toggleVariants({ size: "sm", variant: "ghost" }),
              AUTOMATION_TOGGLE_CLASS
            ),
            "data-automation-action": "toggle",
            "data-slot": "toggle",
            key: "automation",
            type: "button",
          },
          [glyph(glyphs.automation)]
        );
      };

      /** A track's header: its fold, its name, and mute, solo and arm, which `bindTracks` presses. */
      const headerOf = (state: Track) => [
        h(
          "button",
          {
            "aria-expanded": String(state.folded !== true),
            "aria-label": `Fold ${state.name}`,
            class: cn(
              toggleVariants({ size: "sm", variant: "ghost" }),
              FOLD_CLASS,
              "size-6 min-w-6 px-0"
            ),
            "data-slot": "toggle",
            "data-track-action": "fold",
            type: "button",
          },
          [glyph(glyphs.chevronRight)]
        ),
        h(
          "button",
          {
            "aria-description": trackKindLabel(state),
            class: TRACK_NAME_CLASS,
            "data-track-label": "",
            type: "button",
          },
          state.name
        ),
        ...takesButton(state),
        automationButton(state),
        ...headerSwitches(state).map((each) =>
          h(
            "button",
            {
              "aria-label": each.label,
              "aria-pressed": String(each.pressed),
              class: cn(
                toggleVariants({ size: "sm", variant: "outline" }),
                "size-6 min-w-6 px-0",
                each.tone
              ),
              "data-pressed": each.pressed ? "" : undefined,
              "data-slot": "toggle",
              "data-track-action": each.action,
              key: each.action,
              type: "button",
            },
            "glyph" in each ? [glyph(each.glyph)] : each.text
          )
        ),
      ];

      const headRow = (lanes: ReturnType<typeof h>[]) =>
        h(
          "div",
          {
            class:
              "sticky top-0 z-40 flex w-max min-w-full shrink-0 border-foreground/20 border-b bg-background",
          },
          [
            h("div", { class: cn(HEADER_CLASS, HEAD_CORNER_CLASS) }, [
              h("div", { class: "flex grow border-b", "data-grid-menu": "" }),
              h("div", { class: METER_START_CLASS, ref: meterStart }),
            ]),
            h("div", { class: "flex min-w-0 flex-1 flex-col" }, lanes),
          ]
        );

      const markFor = (marker: { at: number; id: string; name: string }) =>
        h(
          Timeline.Mark,
          {
            "aria-label": `Marker ${marker.name}, ${transport.nameOf(marker.at)}`,
            class: cn(wear.mark, wear.markMovable),
            "data-marker": marker.id,
            key: marker.id,
            mark: `marker-${marker.id}`,
            movable: true,
            onDblclick: () => {
              naming.value = marker.id;
            },
            onKeydownCapture: (event: KeyboardEvent) =>
              on.markerKey(event, marker, () => {
                naming.value = marker.id;
              }),
            role: "button",
            tabindex: 0,
            value: marker.at,
          },
          {
            default: () =>
              naming.value === marker.id
                ? h("span", {
                    class: "contents",
                    ref: (host: unknown) => {
                      const el = host as HTMLElement | null;
                      if (el && !el.firstChild) {
                        nameField(el, marker.name, (name) => {
                          naming.value = null;
                          if (
                            name !== undefined &&
                            name.trim() !== marker.name
                          ) {
                            on.renameMarker(marker.id, name);
                          }
                        });
                      }
                    },
                  })
                : marker.name,
          }
        );

      /** How far each clip's edges reach in what it plays, as the last draw found it. */
      let reaches: ReadonlyMap<string, number> = new Map();
      const clipFor = (
        track: Track,
        clip: ReturnType<typeof tracksOf>[number]["clips"][number],
        chosen: boolean,
        /** The lane's name: its track's, or its take lane's. */
        label = track.name
      ) => {
        const { title, ...look } = clipLook({
          ...clip,
          color: clipColorOn(clip, track),
        });
        return h(
          Timeline.Clip,
          {
            ...look,
            "aria-label": `${label}, ${title}`,
            class: [wear.clip, CLIP_LOOK_CLASS],
            clip: clip.id,
            key: clip.id,
            reversed: clip.reversed,
            selected: chosen,
            sourceLength: reaches.get(clip.id),
            value: clip.value,
          },
          {
            default: () => [
              h("div", {
                class: CLIP_CONTENT_CLASS,
                "data-clip-content": clip.id,
              }),
              h("div", {
                class: CLIP_TURNS_CLASS,
                "data-clip-turns": clip.id,
              }),
              h(
                Timeline.ClipHeader,
                { class: wear.clipHeader, clip: clip.id },
                {
                  default: () =>
                    h(
                      "span",
                      {
                        class: wear.clipTitle,
                        "data-slot": "timeline-clip-title",
                      },
                      title
                    ),
                }
              ),
              h(Timeline.ClipFade, {
                class: wear.clipFade,
                clip: clip.id,
                edge: "in",
              }),
              h(Timeline.ClipFade, {
                class: wear.clipFade,
                clip: clip.id,
                edge: "out",
              }),
              h(Timeline.ClipHandle, {
                "aria-label": `${clip.name} start`,
                class: wear.clipHandle,
                clip: clip.id,
                edge: "start",
              }),
              h(Timeline.ClipHandle, {
                "aria-label": `${clip.name} end`,
                class: wear.clipHandle,
                clip: clip.id,
                edge: "end",
              }),
              h(Timeline.ClipFadeHandle, {
                "aria-label": `${clip.name} fade in`,
                class: wear.clipFadeHandle,
                clip: clip.id,
                edge: "in",
              }),
              h(Timeline.ClipFadeHandle, {
                "aria-label": `${clip.name} fade out`,
                class: wear.clipFadeHandle,
                clip: clip.id,
                edge: "out",
              }),
            ],
          }
        );
      };

      /** A take lane's row: its header with its name, and its lane of clips, which `bindTakes` draws what the track plays from in. */
      const takeRowFor = (
        lane: ReturnType<typeof tracksOf>[number],
        owner: Track,
        take: Take,
        lines: number,
        selection: readonly string[]
      ) => {
        const label = takeLabel(owner, take);
        return h(
          Timeline.Track,
          {
            "aria-label": label,
            class: TAKE_ROW_CLASS,
            "data-auditioned": owner.audition === take.id ? "" : undefined,
            "data-take-of": owner.id,
            height: take.height,
            key: take.id,
            maxHeight: TRACK_HEIGHT.max,
            minHeight: TRACK_HEIGHT.min,
            role: "group",
            step: TRACK_HEIGHT.step,
            track: take.id,
          },
          {
            default: () => [
              h(
                Timeline.TrackHeader,
                {
                  class: cn(wear.trackHeaderBase, TAKE_HEADER_CLASS),
                  style: trackLook(owner),
                },
                {
                  default: () => {
                    const alone = auditionToggle(owner, take);
                    return [
                      h(
                        "button",
                        {
                          class: TAKE_NAME_CLASS,
                          "data-take-label": "",
                          type: "button",
                        },
                        take.name
                      ),
                      h(
                        "button",
                        {
                          "aria-label": alone.label,
                          "aria-pressed": String(alone.pressed),
                          class: cn(
                            toggleVariants({ size: "sm", variant: "outline" }),
                            AUDITION_CLASS
                          ),
                          "data-pressed": alone.pressed ? "" : undefined,
                          "data-slot": "toggle",
                          "data-take-action": "audition",
                          type: "button",
                        },
                        [glyph(glyphs.headphones)]
                      ),
                    ];
                  },
                }
              ),
              h(
                Timeline.Lane,
                {
                  class: wear.lane,
                  "data-track": take.id,
                  style: gridLines(lines),
                },
                {
                  default: () => [
                    h(Timeline.Playhead, { class: wear.playhead }),
                    ...lane.clips.map((clip) =>
                      clipFor(owner, clip, selection.includes(clip.id), label)
                    ),
                  ],
                }
              ),
              h(Timeline.TrackResizeHandle, {
                "aria-label": `${label} height`,
                class: wear.resize,
                track: take.id,
              }),
            ],
          }
        );
      };

      /** An automation lane's row: its header with its parameter and its value at the position, and its lane, which `bindAutomation` draws the line in. */
      const automationRowFor = (lane: AutomationLane, lines: number) =>
        h(
          Timeline.Track,
          {
            "aria-label": `${lane.track.name}, ${lane.parameter.label}`,
            class: AUTOMATION_ROW_CLASS,
            "data-automation-of": lane.track.id,
            height: lane.height,
            key: lane.id,
            maxHeight: TRACK_HEIGHT.max,
            minHeight: TRACK_HEIGHT.min,
            role: "group",
            step: TRACK_HEIGHT.step,
            track: lane.id,
          },
          {
            default: () => [
              h(
                Timeline.TrackHeader,
                {
                  class: cn(wear.trackHeaderBase, AUTOMATION_HEADER_CLASS),
                  style: trackLook(lane.track),
                },
                {
                  default: () => [
                    h(
                      "button",
                      {
                        "aria-haspopup": "menu",
                        class: AUTOMATION_NAME_CLASS,
                        "data-automation-label": "",
                        type: "button",
                      },
                      lane.parameter.label
                    ),
                    h("span", {
                      class: AUTOMATION_VALUE_CLASS,
                      "data-automation-value": "",
                    }),
                    h(
                      "button",
                      {
                        "aria-label": "Re-enable automation",
                        class: cn(
                          toggleVariants({ size: "sm", variant: "ghost" }),
                          AUTOMATION_REENABLE_CLASS
                        ),
                        "data-automation-reenable": "",
                        type: "button",
                      },
                      [glyph(glyphs.rotateCcw)]
                    ),
                  ],
                }
              ),
              h(
                Timeline.Lane,
                { class: wear.lane, style: gridLines(lines) },
                {
                  default: () => [
                    h(Timeline.Playhead, { class: wear.playhead }),
                    h("div", {
                      class: AUTOMATION_LANE_CLASS,
                      "data-automation-lane": lane.id,
                    }),
                  ],
                }
              ),
              h(Timeline.TrackResizeHandle, {
                "aria-label": `${lane.track.name}, ${lane.parameter.label} height`,
                class: wear.resize,
                track: lane.id,
              }),
            ],
          }
        );

      /** A track's row: its header, its lane of clips, and its edge, which a folded track has none of. */
      const rowFor = (
        track: ReturnType<typeof tracksOf>[number],
        lines: number,
        selection: readonly string[]
      ) => {
        const owned = own.laneOf(track.id);
        if (owned?.take) {
          return takeRowFor(track, owned.track, owned.take, lines, selection);
        }
        const row = owned?.track;
        if (!row) {
          return null;
        }
        const folded = row.folded === true;
        return h(
          Timeline.Track,
          {
            "aria-label": row.name,
            class: rowClass(row),
            "data-folded": folded ? "" : undefined,
            // Not heard, or a take of it heard alone.
            "data-silent":
              own.heard(track.id) && playedLane(row) === track.id
                ? undefined
                : "",
            height: rowHeight(row),
            key: track.id,
            maxHeight: TRACK_HEIGHT.max,
            minHeight: TRACK_HEIGHT.min,
            role: "group",
            step: TRACK_HEIGHT.step,
            track: track.id,
          },
          {
            default: () => [
              h(
                Timeline.TrackHeader,
                {
                  class: wear.trackHeader,
                  style: trackLook(row),
                },
                { default: () => headerOf(row) }
              ),
              h(
                Timeline.Lane,
                {
                  class: wear.lane,
                  "data-track": track.id,
                  style: gridLines(lines),
                },
                {
                  default: () => [
                    h(Timeline.Playhead, { class: wear.playhead }),
                    ...track.clips.map((clip) =>
                      clipFor(row, clip, selection.includes(clip.id))
                    ),
                  ],
                }
              ),
              folded
                ? null
                : h(Timeline.TrackResizeHandle, {
                    "aria-label": `${row.name} height`,
                    class: wear.resize,
                    track: track.id,
                  }),
            ],
          }
        );
      };

      return () => {
        // Read on every draw: the models are the source.
        const drawn = version.value;
        const state = axis.state();
        const { loop, punch } = transport.state();
        const selection = sequence.selection();
        const tracks = tracksOf(sequence);
        reaches = reachesOf(sequence.get(), sources);
        const transportBar = h(
          "div",
          {
            class:
              "flex shrink-0 items-center border-b bg-background px-3 py-2",
            "data-agent-hidden": "",
          },
          h(
            TransportView,
            {
              ...bar.options,
              ...bar.held(),
              automatable: true,
              countable: true,
              extra: "Tempo and volume",
              metronomable: true,
              punchable: true,
              recordable: true,
              shortcuts: transportSwitchKeys,
            },
            {
              default: () =>
                h(
                  "div",
                  {
                    class: "flex items-center gap-3 @max-sm/transport:flex-col",
                  },
                  [fieldOf(transport.tempo), fieldOf(volume)]
                ),
            }
          )
        );
        return h("div", { class: "flex h-full w-full flex-col" }, [
          transportBar,
          h(
            "div",
            {
              class: cn(FRAME_CLASS, "min-h-0 w-full flex-1"),
              "data-agent-hidden": "",
              "data-draw": drawn,
              ref: watch,
            },
            h(
              Timeline.Root,
              {
                class: wear.root,
                duration: meter.length(),
                onRangeChange: (range: readonly [number, number]) =>
                  view.report(range),
                reveal: view.asked(),
                maxZoom: axis.maxZoom,
                minZoom: state.fit,
                onClipChange: on.onClipChange,
                onClipCommitted: on.onClipCommitted,
                onClipRemove: on.onClipRemove,
                onClipSelectedChange: (
                  _selected: boolean,
                  details: { clip: string; event: PointerEvent; reason: string }
                ) => on.onClipSelected(details),
                onMarkChange: (
                  value: number,
                  details: Details & { mark: string }
                ) =>
                  on.onMarkMove(
                    details.mark.replace("marker-", ""),
                    value,
                    details
                  ),
                onPositionChange: (value: number, details: Details) => {
                  transport.seek(value, {
                    reason: details.reason,
                    source: details.source,
                  });
                },
                onRegionChange: (
                  value: readonly [number, number],
                  details: { reason: string; source?: string }
                ) => on.onLoopChange(value, details),
                onRegionCommitted: () => on.onLoopCommit(),
                onTrackHeightChange: (
                  height: number | undefined,
                  details: { event?: Event; source?: string; track: string }
                ) => on.onResize(details.track, height, details),
                onTrackHeightCommitted: () => on.onResized(),
                onZoomChange: (zoom: number) => axis.zoomTo(zoom),
                position: transport.beat(),
                snapPoints: axis.grid().snap
                  ? snapPointsOf(sequence, markers)
                  : [],
                snapStep: axis.snapStep(sequence.spec.step),
                signatures: meter.get().signatures,
                tempi: meter.get().tempi,
                tempo: transport.state().bpm,
                source: {
                  getSnapshot: transport.beat,
                  subscribe: (listener: () => void) => {
                    const frameId = setInterval(listener, 1000 / 30);
                    return () => clearInterval(frameId);
                  },
                },
                zoom: state.zoom,
              },
              {
                default: () => [
                  h("div", { class: "flex min-h-0 flex-1" }, [
                    h(
                      Timeline.Viewport,
                      {
                        class: wear.viewport,
                      },
                      {
                        default: () => [
                          headRow([
                            h(
                              Timeline.Lane,
                              {
                                "aria-label": "Loop and markers",
                                class:
                                  "h-5 select-none whitespace-nowrap border-b text-foreground text-xs",
                                onDblclick: (event: MouseEvent) =>
                                  on.onMarkerLaneDoubleClick(event, {
                                    length: meter.length(),
                                    step: axis.snapStep(sequence.spec.step),
                                  }),
                              },
                              {
                                default: () => [
                                  h(
                                    Timeline.Region,
                                    {
                                      "aria-label": "Loop",
                                      class: cn(
                                        wear.region,
                                        LOOP_CLASS,
                                        loop.on ? "" : LOOP_OFF_CLASS
                                      ),
                                      "data-punch-in": punch.in
                                        ? ""
                                        : undefined,
                                      "data-punch-out": punch.out
                                        ? ""
                                        : undefined,
                                      region: "loop",
                                      value: [loop.start, loop.end],
                                    },
                                    {
                                      default: () => [
                                        h("span", {
                                          "aria-hidden": "true",
                                          class:
                                            "bg-primary pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(var(--timeline-unit)*var(--timeline-length))] @min-[4rem]/range:hidden",
                                          "data-slot": "timeline-region-extent",
                                        }),
                                        h(Timeline.RegionHandle, {
                                          "aria-label": "Loop start",
                                          class: wear.regionHandle,
                                          edge: "start",
                                          region: "loop",
                                        }),
                                        h(Timeline.RegionHandle, {
                                          "aria-label": "Loop end",
                                          class: wear.regionHandle,
                                          edge: "end",
                                          region: "loop",
                                        }),
                                      ],
                                    }
                                  ),
                                  ...markers.get().map(markFor),
                                ],
                              }
                            ),
                            h(
                              Timeline.Ruler,
                              {
                                "aria-label": "Position",
                                class: wear.ruler,
                                getAriaValueText: transport.nameOf,
                              },
                              {
                                default: () => [
                                  h(Timeline.BarTicks, { class: wear.ticks }),
                                  h("div", {
                                    class: "absolute inset-0",
                                    ref: meterLane,
                                  }),
                                  h(Timeline.Playhead, {
                                    class: wear.playhead,
                                  }),
                                ],
                              }
                            ),
                          ]),
                          ...tracks.flatMap((track, index) => [
                            rowFor(track, state.lines, selection),
                            ...automationAfter(
                              tracks.map((each) => each.id),
                              index,
                              own,
                              automation
                            ).map((lane) =>
                              automationRowFor(lane, state.lines)
                            ),
                          ]),
                          h(
                            "div",
                            {
                              class: UNDER_TRACKS_CLASS,
                              "data-under-tracks": "",
                            },
                            [
                              h("div", {
                                class: cn(HEADER_CLASS, COLUMN_CLASS),
                              }),
                              h(
                                Timeline.Lane,
                                {
                                  class: wear.lane,
                                  style: gridLines(state.lines),
                                },
                                {
                                  default: () =>
                                    h(Timeline.Playhead, {
                                      class: wear.playhead,
                                    }),
                                }
                              ),
                            ]
                          ),
                          h(
                            "div",
                            {
                              class:
                                "sticky bottom-0 z-40 mt-auto flex w-max min-w-full shrink-0 border-foreground/20 border-t bg-background",
                            },
                            [
                              h("div", {
                                class: cn(HEADER_CLASS, COLUMN_CLASS),
                              }),
                              h(
                                Timeline.Lane,
                                { class: "h-5 flex-1 border-b-0" },
                                {
                                  default: () => [
                                    h(Timeline.TimeTicks, {
                                      class: wear.ticks,
                                    }),
                                    h(Timeline.Playhead, {
                                      class: wear.playhead,
                                    }),
                                  ],
                                }
                              ),
                            ]
                          ),
                        ],
                      }
                    ),
                    h(Timeline.TrackScrollbar, { class: wear.trackScrollbar }),
                  ]),
                  h("div", { class: "flex shrink-0 items-stretch" }, [
                    h("div", {
                      class: cn(HEADER_CLASS, "relative shrink-0"),
                      "data-add-track": "",
                    }),
                    h(
                      Timeline.Scrollbar,
                      { "aria-label": "Scroll", class: wear.scrollbar },
                      {
                        default: () =>
                          h(Timeline.ScrollThumb, { class: wear.scrollThumb }),
                      }
                    ),
                  ]),
                ],
              }
            )
          ),
          clipPanel(),
        ]);
      };
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
