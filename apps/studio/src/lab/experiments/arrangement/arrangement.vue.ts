import { createApp, defineComponent, h, onBeforeUnmount, ref } from "vue";
import { ParameterField } from "@/components/audio-ui/parameter-field/vue";
import { FADE_HANDLE_CLASS } from "@/components/audio-ui/timeline/core/fade-curve";
import { Timeline } from "@/components/audio-ui/timeline/vue";
import { Transport as TransportView } from "@/components/audio-ui/transport/vue";
import { toggleVariants } from "@/components/ui/toggle";
import {
  ARRANGEMENT,
  HEADER_CLASS,
} from "@/lab/experiments/arrangement/arrangement.model";
import { transportOptionsOf } from "@/lab/experiments/transport/transport-options";
import { cn } from "@/lib/utils";
import { createArrangementHandlers } from "@/models/arrangement";
import { snapPointsOf } from "@/models/arrangement/clip-drag";
import { bindClips } from "@/models/arrangement/clip-gestures";
import { CLIP_LOOK_CLASS, clipLook } from "@/models/arrangement/clip-look";
import { LOOP_OFF_CLASS, nameField } from "@/models/arrangement/gestures";
import { bindGrid } from "@/models/arrangement/grid-menu";
import { bindLocators } from "@/models/arrangement/locators";
import { bindMeterLane } from "@/models/arrangement/meter-lane";
import { bindSelection } from "@/models/arrangement/selection-gestures";
import { bindViewKeys } from "@/models/arrangement/view-keys";
import type { TimeAxis } from "@/models/axis";
import type { Clips } from "@/models/clips";
import type { GridModel } from "@/models/grid";
import type { Layout } from "@/models/layout";
import type { Markers } from "@/models/markers";
import type { Meter } from "@/models/meter";
import type { Parameter } from "@/models/parameter";
import type { Selection } from "@/models/selection";
import { type Sequence, tracksOf } from "@/models/sequence";
import type { Transport } from "@/models/transport";
import type { View } from "@/models/view";

/** What the arrangement wears: the same classes as the React one. */
const wear = {
  clip: "overflow-hidden bg-primary/25 data-[selected]:bg-primary/40 after:pointer-events-none after:absolute after:inset-0 after:z-40 after:ring-1 after:ring-primary/60 after:ring-inset data-[selected]:after:ring-2 data-[selected]:after:ring-primary has-focus-visible:after:ring-2 has-focus-visible:after:ring-ring group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] data-dragging:z-10 data-disabled:cursor-not-allowed",
  clipFade:
    "text-primary/60 [--clip-fade-shade:color-mix(in_oklab,var(--background)_55%,transparent)] overflow-visible [&_path]:[stroke-linecap:round] [&_path]:[stroke-width:1px] !top-[calc(var(--clip-fade-top)-0.5px)] !h-[calc(100%-var(--clip-fade-top)+0.5px)]",
  clipFadeHandle: FADE_HANDLE_CLASS,
  clipHandle:
    "bg-primary/0 hover:bg-primary/60 has-focus-visible:bg-primary absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3",
  clipHeader:
    "bg-primary/30 data-[selected]:bg-primary/50 relative z-10 flex h-5 cursor-grab border-primary/60 border-b items-center truncate px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  lane: "h-auto flex-1 border-b-0 bg-muted/30",
  mark: "border-s ps-1.5 tabular-nums pointer-events-none inset-y-0 flex items-center data-dragging:z-10",
  markMovable:
    "pointer-events-auto z-10 cursor-ew-resize border-s-2 border-foreground bg-background pe-1.5 font-medium outline-none focus-visible:bg-accent",
  ticks:
    "select-none text-[0.625rem] text-muted-foreground tabular-nums *:top-auto *:bottom-0 *:h-1 *:border-s *:border-foreground/30 *:whitespace-nowrap [&>[data-major]]:h-full [&>[data-major]]:ps-1 [&>[data-major]]:leading-5",
  scrollThumb:
    "inset-y-0 min-w-2 bg-foreground/25 hover:bg-foreground/40 in-data-whole:invisible",
  scrollbar:
    "h-2 w-full min-w-0 flex-1 cursor-pointer border-y bg-muted data-whole:cursor-default has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
  playhead: "bg-primary pointer-events-none inset-y-0 w-px",
  region:
    "bg-primary/25 ring-inset hover:bg-primary/35 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 @container/region inset-y-0 cursor-grab touch-none data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  regionHandle:
    "bg-primary/60 transition-colors hover:bg-primary has-focus-visible:bg-primary active:bg-primary motion-reduce:transition-none absolute inset-y-0 z-15 w-0.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:inset-y-0 data-[edge=end]:after:-right-1.5 data-[edge=end]:after:left-0 data-[edge=start]:after:right-0 data-[edge=start]:after:-left-1.5 pointer-coarse:data-[edge=end]:after:-right-3 pointer-coarse:data-[edge=start]:after:-left-3 in-data-punch-in:data-[edge=start]:w-1 in-data-punch-in:data-[edge=start]:bg-destructive in-data-punch-out:data-[edge=end]:w-1 in-data-punch-out:data-[edge=end]:bg-destructive",
  resize:
    "-bottom-px inset-x-0 z-10 h-0.5 cursor-row-resize bg-primary/0 hover:bg-primary/40 has-focus-visible:bg-primary/60 data-[resizing]:bg-primary/60 absolute touch-none outline-none before:absolute before:inset-x-0 before:-top-2 before:bottom-0 before:content-['']",
  root: "[--timeline-grid-color:color-mix(in_oklab,var(--border)_70%,transparent)] [--timeline-grid-accent-color:color-mix(in_oklab,var(--foreground)_16%,transparent)] flex w-full min-w-0 flex-col data-disabled:opacity-50 overflow-hidden h-full rounded-none border-0",
  ruler:
    "h-5 border-b-0 bg-background text-muted-foreground text-xs has-focus-visible:bg-muted shrink-0 cursor-pointer touch-none select-none data-disabled:pointer-events-none",
  track:
    "relative min-w-full w-max shrink-0 grow basis-16 border-foreground/20 border-b",
  trackSized: "relative min-w-full w-max border-foreground/20 border-b",
  trackHeader:
    "w-44 flex items-center gap-1 border-foreground/20 px-2 border-e bg-background text-sm data-[selected]:bg-muted hover:[--timeline-track-header-z:30] focus-within:[--timeline-track-header-z:30]",
  trackScrollbar:
    "w-2 shrink-0 cursor-pointer border-s bg-muted [&>[data-slot=timeline-track-scroll-thumb]]:min-h-2 [&>[data-slot=timeline-track-scroll-thumb]]:bg-foreground/25 [&>[data-slot=timeline-track-scroll-thumb]]:hover:bg-foreground/40 [&[hidden]]:hidden",
  viewport:
    "bg-background relative min-h-0 min-w-0 overscroll-x-contain scrollbar-none [&::-webkit-scrollbar]:hidden flex flex-1 flex-col",
};

type Switches = { mute: Parameter; solo: Parameter };

/** A line every `step` units, from the lane's own unit so it follows the zoom. */
const gridLines = (step: number) => ({
  backgroundImage:
    "repeating-linear-gradient(to right, var(--timeline-grid-color) 0 1px, transparent 1px 100%)",
  backgroundSize: `calc(var(--timeline-unit) * ${step}) 100%`,
});

const DEFAULTS = { height: 64, maxHeight: 240, minHeight: 48, step: 8 };

type Details = { cancel: () => void; reason: string; source?: string };

/**
 * The arrangement in Vue: the head (loop, ruler, markers), a row for each
 * track with its clips, and the navigator, drawn as the React one is and moved
 * through the same handlers, so the agent, Undo and the guard see the same
 * changes. Returns how to take it away.
 */
export function mountArrangementVue(
  into: Element,
  models: {
    axis: TimeAxis;
    layout: Layout;
    markers: Markers;
    meter: Meter;
    clips: Clips;
    grid: GridModel;
    selected: Selection;
    sequence: Sequence;
    switches: Record<string, Switches>;
    transport: Transport;
    view: View;
  }
) {
  const {
    axis,
    layout,
    markers,
    meter,
    clips,
    grid,
    selected,
    sequence,
    switches,
    transport,
    view,
  } = models;
  const on = createArrangementHandlers({
    layout,
    markers,
    sequence,
    transport,
  });
  const bar = transportOptionsOf(transport, meter, ARRANGEMENT.length);
  const { tempo } = transport;
  const tempoOrigin = ({ reason, source }: Details) => ({ reason, source });
  const app = createApp(
    defineComponent(() => {
      // Any model's change draws again: what is drawn is read from the models.
      const version = ref(0);
      const bump = () => {
        version.value += 1;
      };
      const frame = ref<HTMLElement | null>(null);
      const naming = ref<string | null>(null);
      const stops = [
        sequence.subscribe(bump),
        markers.subscribe(bump),
        meter.subscribe(bump),
        layout.subscribe(bump),
        transport.subscribe(bump),
        view.subscribe(bump),
        axis.subscribe(bump),
        ...Object.values(switches).flatMap((own) => [
          own.mute.subscribe(bump),
          own.solo.subscribe(bump),
        ]),
      ];
      const observer = new ResizeObserver(() => {
        if (frame.value) {
          axis.measure(frame.value.clientWidth);
        }
      });
      let unbindMeter: (() => void) | undefined;
      // The meter's lane is drawn by its binding, once, in the element Vue leaves empty.
      const meterLane = (element: unknown) => {
        const lane = element as HTMLElement | null;
        if (lane && !unbindMeter) {
          unbindMeter = bindMeterLane(
            lane,
            { meter, transport },
            {
              length: ARRANGEMENT.length,
              step: () => axis.snapStep(sequence.spec.step),
            }
          );
          stops.push(unbindMeter);
        }
      };
      const watch = (element: unknown) => {
        const next = element as HTMLElement | null;
        if (next && next !== frame.value) {
          frame.value = next;
          stops.push(
            bindLocators(next, markers, transport),
            bindViewKeys(next, view),
            bindGrid(next, grid, axis),
            bindClips(next, { clips, selection: selected, sequence }),
            bindSelection(
              next,
              { meter, selection: selected },
              {
                length: ARRANGEMENT.length,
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

      const toggle = (parameter: Parameter) =>
        h(
          "button",
          {
            "aria-label": parameter.label,
            "aria-pressed": String(parameter.get() === true),
            class: cn(
              toggleVariants({ size: "sm", variant: "outline" }),
              "size-6 px-0"
            ),
            "data-agent-hidden": "",
            "data-slot": "toggle",
            "data-pressed": parameter.get() === true ? "" : undefined,
            onClick: (event: MouseEvent) =>
              parameter.set(parameter.get() !== true, {
                reason: "press",
                source: event.detail === 0 ? "keyboard" : "mouse",
              }),
            type: "button",
          },
          parameter.label.startsWith("Mute") ? "M" : "S"
        );

      const headRow = (lanes: ReturnType<typeof h>[]) =>
        h(
          "div",
          {
            class:
              "sticky top-0 z-40 flex w-max min-w-full shrink-0 border-foreground/20 border-b bg-background",
          },
          [
            h(
              "div",
              {
                class: cn(
                  HEADER_CLASS,
                  "sticky left-0 z-20 flex min-h-6 shrink-0 items-center self-stretch border-foreground/20 border-e bg-background ps-3 text-muted-foreground text-xs tabular-nums"
                ),
              },
              [h("div", { "data-grid-menu": "" })]
            ),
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

      const clipFor = (
        track: { label: string },
        clip: ReturnType<typeof tracksOf>[number]["clips"][number],
        chosen: boolean
      ) => {
        const { title, ...look } = clipLook(clip);
        return h(
          Timeline.Clip,
          {
            ...look,
            "aria-label": `${track.label}, ${title}`,
            class: [wear.clip, CLIP_LOOK_CLASS],
            clip: clip.id,
            selected: chosen,
            value: clip.value,
          },
          {
            default: () => [
              h(
                Timeline.ClipHeader,
                { class: wear.clipHeader, clip: clip.id },
                {
                  default: () =>
                    h("span", { class: "min-w-0 truncate" }, title),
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

      return () => {
        // Read on every draw: the models are the source.
        const drawn = version.value;
        const state = axis.state();
        const { loop, punch } = transport.state();
        const selection = sequence.selection();
        const tracks = tracksOf(sequence);
        const descriptor = tempo.descriptor as {
          max: number;
          min: number;
          step: number;
          unit?: string;
        };
        const transportBar = h(
          "div",
          {
            class:
              "flex shrink-0 items-center border-b bg-background px-3 py-2",
            "data-agent-hidden": "",
          },
          h(
            TransportView,
            { ...bar.options, ...bar.held(), extra: "Tempo", punchable: true },
            {
              default: () =>
                h("div", { class: "w-44" }, [
                  h(ParameterField, {
                    label: tempo.label,
                    locale: tempo.locale,
                    max: descriptor.max,
                    min: descriptor.min,
                    onValueChange: (next: number, details: unknown) => {
                      const made = details as Details;
                      tempo.begin(tempoOrigin(made));
                      if (!tempo.set(next, tempoOrigin(made)).ok) {
                        made.cancel();
                      }
                    },
                    onValueCommit: () => tempo.end(),
                    step: descriptor.step,
                    unit: descriptor.unit,
                    value: tempo.get() as number,
                  }),
                ]),
            }
          )
        );
        return h("div", { class: "flex h-full w-full flex-col" }, [
          transportBar,
          h(
            "div",
            {
              class: "@container min-h-0 w-full flex-1",
              "data-draw": drawn,
              ref: watch,
            },
            h(
              Timeline.Root,
              {
                class: wear.root,
                duration: ARRANGEMENT.length,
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
                onTrackHeightChange: (
                  height: number | undefined,
                  details: { track: string; source?: string }
                ) =>
                  on.onResize(details.track, height, details.source ?? "mouse"),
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
                                  "h-5 select-none whitespace-nowrap border-b-0 text-foreground text-xs",
                                onDblclick: (event: MouseEvent) =>
                                  on.onMarkerLaneDoubleClick(event, {
                                    length: ARRANGEMENT.length,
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
                              Timeline.Lane,
                              {
                                "aria-label": "Signatures and tempi",
                                class: "h-5 select-none border-b-0 text-xs",
                              },
                              {
                                default: () => [
                                  h("div", {
                                    class: "absolute inset-0",
                                    ref: meterLane,
                                  }),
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
                                  h(Timeline.Playhead, {
                                    class: wear.playhead,
                                  }),
                                ],
                              }
                            ),
                          ]),
                          ...tracks.map((track) => {
                            const own = switches[track.id];
                            if (!own) {
                              return null;
                            }
                            return h(
                              Timeline.Track,
                              {
                                "aria-label": track.label,
                                class:
                                  layout.get()[track.id] === undefined
                                    ? wear.track
                                    : wear.trackSized,
                                height: layout.get()[track.id],
                                maxHeight: DEFAULTS.maxHeight,
                                minHeight: DEFAULTS.minHeight,
                                step: DEFAULTS.step,
                                track: track.id,
                              },
                              {
                                default: () => [
                                  h(
                                    Timeline.TrackHeader,
                                    {
                                      class: cn(wear.trackHeader, HEADER_CLASS),
                                    },
                                    {
                                      default: () => [
                                        h(
                                          "span",
                                          {
                                            class:
                                              "flex-1 truncate font-medium text-sm",
                                          },
                                          track.label
                                        ),
                                        toggle(own.mute),
                                        toggle(own.solo),
                                      ],
                                    }
                                  ),
                                  h(
                                    Timeline.Lane,
                                    {
                                      class: wear.lane,
                                      "data-track": track.id,
                                      style: gridLines(state.lines),
                                    },
                                    {
                                      default: () => [
                                        h(Timeline.Playhead, {
                                          class: wear.playhead,
                                        }),
                                        ...track.clips.map((clip) =>
                                          clipFor(
                                            track,
                                            clip,
                                            selection.includes(clip.id)
                                          )
                                        ),
                                      ],
                                    }
                                  ),
                                  h(Timeline.TrackResizeHandle, {
                                    "aria-label": `${track.label} height`,
                                    class: wear.resize,
                                    track: track.id,
                                  }),
                                ],
                              }
                            );
                          }),
                          h(
                            "div",
                            {
                              class:
                                "sticky bottom-0 z-40 mt-auto flex w-max min-w-full shrink-0 border-foreground/20 border-t bg-background",
                            },
                            [
                              h("div", {
                                class: cn(
                                  HEADER_CLASS,
                                  "sticky left-0 z-20 shrink-0 border-foreground/20 border-e bg-background"
                                ),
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
                    h("span", {
                      "aria-hidden": "true",
                      class: cn(
                        HEADER_CLASS,
                        "shrink-0 border-y border-e bg-muted"
                      ),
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
        ]);
      };
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
