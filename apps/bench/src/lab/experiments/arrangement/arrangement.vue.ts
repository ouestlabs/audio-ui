import { createApp, defineComponent, h, onBeforeUnmount, ref } from "vue";
import type { FadeShape } from "@/components/audio-ui/timeline/core/clip";
import {
  fadeCurveKeyDown,
  fadeCurvePointerDown,
  fadeCurveView,
} from "@/components/audio-ui/timeline/core/fade-curve";
import { Timeline } from "@/components/audio-ui/timeline/vue";
import { buttonVariants } from "@/components/ui/button";
import { toggleVariants } from "@/components/ui/toggle";
import {
  ARRANGEMENT,
  HEADER_WIDTH,
} from "@/lab/experiments/arrangement/arrangement.model";
import { cn } from "@/lib/utils";
import { createArrangementHandlers } from "@/models/arrangement";
import { nameField } from "@/models/arrangement/gestures";
import type { TimeAxis } from "@/models/axis";
import type { Layout } from "@/models/layout";
import type { Markers } from "@/models/markers";
import type { Parameter } from "@/models/parameter";
import { type Sequence, tracksOf } from "@/models/sequence";
import type { Transport } from "@/models/transport";

/** What the arrangement wears: the same classes as the React one. */
const wear = {
  clip: "rounded-[min(var(--radius-sm),6px)] overflow-hidden bg-primary/25 data-[selected]:bg-primary/40 after:pointer-events-none after:absolute after:inset-0 after:z-40 after:rounded-[inherit] after:ring-1 after:ring-primary/60 after:ring-inset data-[selected]:after:ring-2 data-[selected]:after:ring-primary has-focus-visible:after:ring-2 has-focus-visible:after:ring-ring group/clip isolate inset-y-0 touch-none [--clip-fade-top:1.25rem] data-dragging:z-10 data-disabled:cursor-not-allowed",
  clipFade:
    "text-primary/60 [--clip-fade-shade:color-mix(in_oklab,var(--background)_55%,transparent)] overflow-visible [&_path]:[stroke-linecap:round] [&_path]:[stroke-width:1px] !top-[calc(var(--clip-fade-top)-0.5px)] !h-[calc(100%-var(--clip-fade-top)+0.5px)]",
  clipFadeHandle:
    "rounded-[min(var(--radius-sm),6px)] border-ring border bg-card hover:ring-2 hover:ring-ring/40 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 active:ring-3 active:ring-ring/50 motion-reduce:transition-none top-(--clip-fade-top) z-20 size-2.5 cursor-ew-resize opacity-0 transition-opacity group-hover/clip:opacity-100 group-data-selected/clip:opacity-100 data-dragging:opacity-100 has-focus-visible:opacity-100 after:absolute after:-inset-1 pointer-coarse:opacity-100 pointer-coarse:after:-inset-2",
  clipHandle:
    "bg-primary/0 hover:bg-primary/60 has-focus-visible:bg-primary absolute inset-y-0 z-10 w-2 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:-inset-x-1.5 after:inset-y-0 pointer-coarse:after:-inset-x-3",
  clipHeader:
    "bg-primary/30 data-[selected]:bg-primary/50 relative z-10 flex h-5 cursor-grab border-primary/60 border-b items-center truncate px-2 text-xs data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  lane: "h-auto flex-1 border-b-0 bg-muted/30",
  mark: "border-s ps-1.5 tabular-nums pointer-events-none inset-y-0 flex items-center data-dragging:z-10",
  markMovable:
    "pointer-events-auto cursor-ew-resize outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
  navigator: "h-5 bg-muted/60 shrink-0 select-none",
  navigatorHandle:
    "bg-primary/60 transition-colors hover:bg-primary has-focus-visible:bg-primary active:bg-primary motion-reduce:transition-none inset-y-0 w-0.5 cursor-ew-resize after:absolute after:-inset-x-1.5 after:inset-y-0",
  navigatorWindow:
    "bg-primary/25 hover:bg-primary/35 has-focus-visible:ring-2 has-focus-visible:ring-ring/50 inset-y-0 cursor-grab active:cursor-grabbing",
  playhead: "bg-primary pointer-events-none inset-y-0 w-px",
  range:
    "bg-primary/25 ring-inset hover:bg-primary/35 has-focus-visible:ring-3 has-focus-visible:ring-ring/50 @container/range inset-y-0 cursor-grab touch-none data-dragging:cursor-grabbing data-disabled:cursor-not-allowed",
  rangeHandle:
    "bg-primary/60 transition-colors hover:bg-primary has-focus-visible:bg-primary active:bg-primary motion-reduce:transition-none absolute inset-y-0 w-0.5 cursor-ew-resize data-[edge=end]:right-0 data-[edge=start]:left-0 after:absolute after:inset-y-0 data-[edge=end]:after:-right-1.5 data-[edge=end]:after:left-0 data-[edge=start]:after:right-0 data-[edge=start]:after:-left-1.5 pointer-coarse:data-[edge=end]:after:-right-3 pointer-coarse:data-[edge=start]:after:-left-3",
  resize:
    "-bottom-px inset-x-0 z-10 h-0.5 cursor-row-resize bg-primary/0 hover:bg-primary/40 has-focus-visible:bg-primary/60 data-[resizing]:bg-primary/60 absolute touch-none outline-none before:absolute before:inset-x-0 before:-top-2 before:bottom-0 before:content-['']",
  root: "[--timeline-grid-color:color-mix(in_oklab,var(--border)_70%,transparent)] [--timeline-grid-accent-color:color-mix(in_oklab,var(--foreground)_16%,transparent)] flex w-full min-w-0 flex-col data-disabled:opacity-50 overflow-hidden rounded-lg border",
  ruler:
    "h-6 flex-1 border-b-0 bg-background text-muted-foreground text-xs has-focus-visible:bg-muted cursor-pointer touch-none select-none data-disabled:pointer-events-none",
  track: "relative min-w-full w-max border-foreground/20 border-b",
  trackHeader:
    "w-44 flex items-center gap-1 border-foreground/20 px-2 border-e bg-background text-sm data-[selected]:bg-muted hover:[--timeline-track-header-z:30] focus-within:[--timeline-track-header-z:30]",
  viewport:
    "bg-background relative min-h-0 min-w-0 overscroll-x-contain scrollbar-none [&::-webkit-scrollbar]:hidden",
};

type Switches = { mute: Parameter; solo: Parameter };

/** How a grid's step is named, the way a ruler's menu names it. */
const gridLabel = (beats: number) =>
  beats >= 4 ? `${beats / 4} bar` : `1/${Math.round(4 / beats)}`;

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
    sequence: Sequence;
    switches: Record<string, Switches>;
    transport: Transport;
  }
) {
  const { axis, layout, markers, sequence, switches, transport } = models;
  const on = createArrangementHandlers({
    layout,
    markers,
    sequence,
    transport,
  });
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
        layout.subscribe(bump),
        transport.subscribe(bump),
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
      const watch = (element: unknown) => {
        const next = element as HTMLElement | null;
        if (next && next !== frame.value) {
          frame.value = next;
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

      const headRow = (
        label: string,
        lane: ReturnType<typeof h>,
        trailing?: ReturnType<typeof h>
      ) =>
        h(
          "div",
          { class: "flex w-max min-w-full border-foreground/20 border-b" },
          [
            h(
              "div",
              {
                class:
                  "sticky left-0 z-20 flex h-6 shrink-0 items-center border-foreground/20 border-e bg-background ps-3 text-muted-foreground text-xs tabular-nums",
                style: { width: `${HEADER_WIDTH}px` },
              },
              [
                h("span", { "aria-hidden": "true", class: "me-auto" }, label),
                trailing,
              ]
            ),
            h("div", { class: "flex min-w-0 flex-1 flex-col" }, [lane]),
          ]
        );

      const markerButtons = () =>
        h(
          "span",
          { class: "flex", "data-agent-hidden": "" },
          [
            ["Previous marker", "\u2039", () => on.jump(false)],
            ["Next marker", "\u203a", () => on.jump(true)],
            ["Add a marker at the playhead", "+", () => on.addMarker()],
          ].map(([label, glyph, click]) =>
            h(
              "button",
              {
                "aria-label": label as string,
                class: cn(
                  buttonVariants({ size: "icon-xs", variant: "ghost" })
                ),
                "data-slot": "button",
                onClick: click as () => void,
                type: "button",
              },
              glyph as string
            )
          )
        );

      const markFor = (marker: { at: number; id: string; name: string }) =>
        h(
          Timeline.Mark,
          {
            "aria-label": `Marker ${marker.name}, ${transport.nameOf(marker.at)}`,
            class: cn(wear.mark, wear.markMovable),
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

      const curveFor = (
        clip: ReturnType<typeof tracksOf>[number]["clips"][number],
        edge: "in" | "out"
      ) => {
        const length = edge === "in" ? clip.value.fadeIn : clip.value.fadeOut;
        if (!(length > 0)) {
          return null;
        }
        const shape: FadeShape =
          (edge === "in" ? clip.value.fadeInShape : clip.value.fadeOutShape) ??
          "linear";
        const view = fadeCurveView(edge, shape);
        const change = (next: FadeShape, details: { source: string }) =>
          on.onFadeShape(clip.id, edge, next, details.source);
        return h("div", {
          ...view.attrs,
          "aria-label": `${clip.name} fade ${edge} curve`,
          onKeydown: (event: KeyboardEvent) =>
            fadeCurveKeyDown(event, shape, change),
          onPointerdown: (event: PointerEvent) =>
            fadeCurvePointerDown(event, shape, change),
          style: view.style,
        });
      };

      const clipFor = (
        track: { label: string },
        clip: ReturnType<typeof tracksOf>[number]["clips"][number],
        selected: boolean
      ) =>
        h(
          Timeline.Clip,
          {
            "aria-label": `${track.label}, ${clip.name}`,
            class: wear.clip,
            clip: clip.id,
            selected,
            value: clip.value,
          },
          {
            default: () => [
              h(
                Timeline.ClipHeader,
                { class: wear.clipHeader, clip: clip.id },
                {
                  default: () =>
                    h("span", { class: "min-w-0 truncate" }, clip.name),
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
              curveFor(clip, "in"),
              curveFor(clip, "out"),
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

      return () => {
        // Read on every draw: the models are the source.
        const drawn = version.value;
        const state = axis.state();
        const { loop } = transport.state();
        const selection = sequence.selection();
        const tracks = tracksOf(sequence);
        return h(
          "div",
          { class: "w-[48rem]", "data-draw": drawn, ref: watch },
          h(
            Timeline.Root,
            {
              class: wear.root,
              duration: ARRANGEMENT.length,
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
              onRangeChange: (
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
              snapStep: axis.snapStep(sequence.spec.step),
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
                h(
                  Timeline.Viewport,
                  {
                    class: wear.viewport,
                    onPointerdown: (event: PointerEvent) =>
                      on.onLanePress(event.target as Element),
                  },
                  {
                    default: () => [
                      headRow(
                        "Loop",
                        h(
                          "div",
                          { class: "relative h-6" },
                          h(
                            Timeline.Lane,
                            { class: "h-6 border-b-0" },
                            {
                              default: () => [
                                h(
                                  Timeline.Range,
                                  {
                                    "aria-label": "Loop",
                                    class: cn(
                                      wear.range,
                                      loop.on ? "" : "opacity-40"
                                    ),
                                    range: "loop",
                                    value: [loop.start, loop.end],
                                  },
                                  {
                                    default: () => [
                                      h("span", {
                                        "aria-hidden": "true",
                                        class:
                                          "bg-primary pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(var(--timeline-unit)*var(--timeline-length))] @min-[4rem]/range:hidden",
                                        "data-slot": "timeline-range-extent",
                                      }),
                                      h(Timeline.RangeHandle, {
                                        "aria-label": "Loop start",
                                        class: wear.rangeHandle,
                                        edge: "start",
                                        range: "loop",
                                      }),
                                      h(Timeline.RangeHandle, {
                                        "aria-label": "Loop end",
                                        class: wear.rangeHandle,
                                        edge: "end",
                                        range: "loop",
                                      }),
                                    ],
                                  }
                                ),
                                h(Timeline.Playhead, { class: wear.playhead }),
                              ],
                            }
                          )
                        )
                      ),
                      headRow(
                        gridLabel(state.grid),
                        h(
                          Timeline.Ruler,
                          {
                            "aria-label": "Position",
                            class: wear.ruler,
                            getAriaValueText: transport.nameOf,
                          },
                          {
                            default: () => [
                              ...state.marks.map((mark) =>
                                h(
                                  Timeline.Mark,
                                  {
                                    class: wear.mark,
                                    mark: `bar-${mark.at}`,
                                    value: mark.at,
                                  },
                                  { default: () => mark.label }
                                )
                              ),
                              h(Timeline.Playhead, { class: wear.playhead }),
                            ],
                          }
                        )
                      ),
                      headRow(
                        "Markers",
                        h(
                          Timeline.Lane,
                          { class: "h-6 border-b-0 text-foreground text-xs" },
                          { default: () => markers.get().map(markFor) }
                        ),
                        markerButtons()
                      ),
                      ...tracks.map((track) => {
                        const own = switches[track.id];
                        if (!own) {
                          return null;
                        }
                        return h(
                          Timeline.Track,
                          {
                            "aria-label": track.label,
                            class: wear.track,
                            height: layout.heightOf(track.id),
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
                                  class: wear.trackHeader,
                                  style: { width: `${HEADER_WIDTH}px` },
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
                                  seekable: true,
                                  style: gridLines(state.grid),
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
                    ],
                  }
                ),
                h("div", { class: "flex items-stretch" }, [
                  h(
                    "span",
                    {
                      class:
                        "flex shrink-0 items-center border-foreground/20 border-e ps-3 text-muted-foreground text-xs",
                      style: { width: `${HEADER_WIDTH}px` },
                    },
                    "Zoom"
                  ),
                  h(
                    "div",
                    { class: "min-w-0 flex-1" },
                    h(
                      Timeline.Navigator,
                      { class: wear.navigator, minWindowWidth: 48 },
                      {
                        default: () => [
                          h(Timeline.NavigatorWindow, {
                            "aria-label": "Visible range",
                            class: wear.navigatorWindow,
                          }),
                          h(Timeline.NavigatorHandle, {
                            "aria-label": "Start of the visible range",
                            class: wear.navigatorHandle,
                            edge: "start",
                          }),
                          h(Timeline.NavigatorHandle, {
                            "aria-label": "End of the visible range",
                            class: cn(
                              wear.navigatorHandle,
                              "data-[edge=end]:-translate-x-full"
                            ),
                            edge: "end",
                          }),
                        ],
                      }
                    )
                  ),
                ]),
              ],
            }
          )
        );
      };
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
