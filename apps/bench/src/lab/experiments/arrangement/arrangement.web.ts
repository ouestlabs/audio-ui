import "@/components/audio-ui/timeline/web";
import type { FadeShape } from "@/components/audio-ui/timeline/core/clip";
import {
  fadeCurveKeyDown,
  fadeCurvePointerDown,
  fadeCurveView,
} from "@/components/audio-ui/timeline/core/fade-curve";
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
import type { Marker, Markers } from "@/models/markers";
import type { Parameter } from "@/models/parameter";
import { type Sequence, tracksOf } from "@/models/sequence";
import { positionSourceOf, type Transport } from "@/models/transport";
import { bindTimeAxis } from "@/models/web";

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

const LIMITS = { height: 64, maxHeight: 240, minHeight: 48, step: 8 };

/** How a grid's step is named, the way a ruler's menu names it. */
const gridLabel = (beats: number) =>
  beats >= 4 ? `${beats / 4} bar` : `1/${Math.round(4 / beats)}`;

/** An element with its attributes, classes and children, as a page writes it. */
function tag(
  name: string,
  attributes: Record<string, string | undefined> = {},
  children: (Element | string)[] = []
) {
  const element = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined) {
      element.setAttribute(key, value);
    }
  }
  element.append(...children);
  return element;
}

const part = (
  name: string,
  attributes: Record<string, string | undefined> = {},
  children: (Element | string)[] = []
) => tag(`audio-ui-timeline-${name}`, attributes, children);

type Detail<Extra = object> = CustomEvent<
  { reason: string; source?: string; value: number } & Extra
>;

/** Cancels the move the guard refused: the event's own `preventDefault`. */
const cancelOf = (event: Event) => () => event.preventDefault();

/**
 * The arrangement as custom elements: the head (loop, ruler, markers), a row
 * for each track with its clips, and the navigator, written with the React
 * classes and moved through the same handlers, so the agent, Undo and the
 * guard see the same changes. Returns how to take it away.
 */
export function mountArrangementElements(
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
  const frame = tag("div", { class: "w-[48rem]" });
  const timeline = tag("audio-ui-timeline", {
    class: wear.root,
    duration: String(ARRANGEMENT.length),
    "data-slot": "timeline-root",
  }) as HTMLElement & Record<string, unknown>;
  const viewport = part("viewport", { class: wear.viewport });

  /** A row of the head: its label and what acts on it, then its lane. */
  const headRow = (title: HTMLElement, lane: Element, trailing?: Element) => {
    const cell = tag(
      "div",
      {
        class:
          "sticky left-0 z-20 flex h-6 shrink-0 items-center border-foreground/20 border-e bg-background ps-3 text-muted-foreground text-xs tabular-nums",
        style: `width:${HEADER_WIDTH}px`,
      },
      [title, ...(trailing ? [trailing] : [])]
    );
    return tag(
      "div",
      { class: "flex w-max min-w-full border-foreground/20 border-b" },
      [cell, tag("div", { class: "flex min-w-0 flex-1 flex-col" }, [lane])]
    );
  };
  const label = (text: string) =>
    tag("span", { "aria-hidden": "true", class: "me-auto" }, [text]);

  // The loop row
  const range = part("range", {
    "aria-label": "Loop",
    class: wear.range,
    range: "loop",
  }) as HTMLElement & Record<string, unknown>;
  range.append(
    tag("span", {
      "aria-hidden": "true",
      class:
        "bg-primary pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(var(--timeline-unit)*var(--timeline-length))] @min-[4rem]/range:hidden",
      "data-slot": "timeline-range-extent",
    }),
    part("range-start", {
      "aria-label": "Loop start",
      class: wear.rangeHandle,
      range: "loop",
    }),
    part("range-end", {
      "aria-label": "Loop end",
      class: wear.rangeHandle,
      range: "loop",
    })
  );
  const loopLane = part("lane", { class: "h-6 border-b-0" }, [
    range,
    part("playhead", { class: wear.playhead }),
  ]);
  const loopRow = headRow(label("Loop"), loopLane);

  // The ruler row: its numbers follow the zoom
  const ruler = part("ruler", {
    "aria-label": "Position",
    class: wear.ruler,
  }) as HTMLElement & Record<string, unknown>;
  ruler.getAriaValueText = transport.nameOf;
  const gridName = label("");
  const rulerRow = headRow(gridName, ruler);

  // The markers row
  const markerLane = part("lane", {
    class: "h-6 border-b-0 text-foreground text-xs",
  });
  const steps = tag("span", { class: "flex", "data-agent-hidden": "" });
  for (const [name, glyph, act] of [
    ["Previous marker", "\u2039", () => on.jump(false)],
    ["Next marker", "\u203a", () => on.jump(true)],
    ["Add a marker at the playhead", "+", () => on.addMarker()],
  ] as const) {
    const button = tag(
      "button",
      {
        "aria-label": name,
        class: cn(buttonVariants({ size: "icon-xs", variant: "ghost" })),
        "data-slot": "button",
        type: "button",
      },
      [glyph]
    );
    button.addEventListener("click", act);
    steps.append(button);
  }
  const markersRow = headRow(label("Markers"), markerLane, steps);

  viewport.append(loopRow, rulerRow, markersRow);

  // The track rows
  const rows = new Map<
    string,
    {
      lane: HTMLElement;
      mute: HTMLElement;
      solo: HTMLElement;
      track: HTMLElement & Record<string, unknown>;
      clips: string;
    }
  >();
  const toggle = (parameter: Parameter) => {
    const button = tag(
      "button",
      {
        "aria-label": parameter.label,
        class: cn(
          toggleVariants({ size: "sm", variant: "outline" }),
          "size-6 px-0"
        ),
        "data-agent-hidden": "",
        "data-slot": "toggle",
        type: "button",
      },
      [parameter.label.startsWith("Mute") ? "M" : "S"]
    );
    button.addEventListener("click", (event) => {
      parameter.set(parameter.get() !== true, {
        reason: "press",
        source: event.detail === 0 ? "keyboard" : "mouse",
      });
    });
    return button;
  };
  for (const lane of ARRANGEMENT.lanes ?? []) {
    const own = switches[lane.id];
    if (!own) {
      continue;
    }
    const mute = toggle(own.mute);
    const solo = toggle(own.solo);
    const clipLane = part("lane", {
      class: wear.lane,
      "data-track": lane.id,
      seekable: "",
    });
    const track = part(
      "track",
      { "aria-label": lane.label, class: wear.track, track: lane.id },
      [
        part(
          "track-header",
          { class: wear.trackHeader, style: `width:${HEADER_WIDTH}px` },
          [
            tag("span", { class: "flex-1 truncate font-medium text-sm" }, [
              lane.label,
            ]),
            mute,
            solo,
          ]
        ),
        clipLane,
        part("track-resize-handle", {
          "aria-label": `${lane.label} height`,
          class: wear.resize,
          track: lane.id,
        }),
      ]
    ) as HTMLElement & Record<string, unknown>;
    Object.assign(track, {
      height: LIMITS.height,
      maxHeight: LIMITS.maxHeight,
      minHeight: LIMITS.minHeight,
      step: LIMITS.step,
    });
    rows.set(lane.id, { clips: "", lane: clipLane, mute, solo, track });
    viewport.append(track);
  }

  // The navigator row
  const navigator = part("navigator", {
    class: wear.navigator,
  }) as HTMLElement & Record<string, unknown>;
  navigator.setAttribute("min-window-width", "48");
  navigator.append(
    part("navigator-window", {
      "aria-label": "Visible range",
      class: wear.navigatorWindow,
    }),
    part("navigator-start", {
      "aria-label": "Start of the visible range",
      class: wear.navigatorHandle,
    }),
    part("navigator-end", {
      "aria-label": "End of the visible range",
      class: cn(wear.navigatorHandle, "data-[edge=end]:-translate-x-full"),
    })
  );
  const zoomRow = tag("div", { class: "flex items-stretch" }, [
    tag(
      "span",
      {
        class:
          "flex shrink-0 items-center border-foreground/20 border-e ps-3 text-muted-foreground text-xs",
        style: `width:${HEADER_WIDTH}px`,
      },
      ["Zoom"]
    ),
    tag("div", { class: "min-w-0 flex-1" }, [navigator]),
  ]);

  timeline.append(viewport, zoomRow);
  Object.assign(timeline, { source: positionSourceOf(transport) });
  frame.append(timeline);
  into.append(frame);

  /** What the models say, written onto the elements: values as properties, and lanes rebuilt only when what they hold changed. */
  const showHead = () => {
    const { loop } = transport.state();
    Object.assign(range, { value: [loop.start, loop.end] });
    range.classList.toggle("opacity-40", !loop.on);
    const state = axis.state();
    gridName.textContent = gridLabel(state.grid);
    const marks = state.marks
      .map((mark) => `${mark.at}:${mark.label}`)
      .join("|");
    if (ruler.getAttribute("data-marks") !== marks) {
      ruler.setAttribute("data-marks", marks);
      for (const old of ruler.querySelectorAll(
        ":scope > audio-ui-timeline-mark"
      )) {
        old.remove();
      }
      for (const mark of state.marks) {
        const node = part(
          "mark",
          { class: wear.mark, mark: `bar-${mark.at}` },
          [mark.label]
        );
        Object.assign(node, { value: mark.at });
        ruler.prepend(node);
      }
    }
  };

  let naming: string | null = null;
  type MarkerNode = HTMLElement & { marker?: Marker; naming?: boolean };
  const markerNodes = new Map<string, MarkerNode>();

  /** A marker's element, made once: its handlers read the marker it holds now, so a change never rebuilds it and the focus stays. */
  const makeMarkerNode = (marker: Marker) => {
    const node = part("mark", {
      class: cn(wear.mark, wear.markMovable),
      mark: `marker-${marker.id}`,
      movable: "",
      role: "button",
      tabindex: "0",
    }) as MarkerNode;
    const startNaming = () => {
      naming = marker.id;
      showMarkers();
    };
    node.addEventListener(
      "keydown",
      (event) => {
        if (node.marker) {
          on.markerKey(event as KeyboardEvent, node.marker, startNaming);
        }
      },
      true
    );
    node.addEventListener("dblclick", startNaming);
    return node;
  };

  /** Puts the name field in a marker's element, or the name back. */
  const showName = (node: MarkerNode, marker: Marker) => {
    const isNaming = naming === marker.id;
    if (isNaming && !node.naming) {
      node.naming = true;
      const host = tag("span", { class: "contents" });
      node.replaceChildren(host);
      queueMicrotask(() =>
        nameField(host, marker.name, (name) => {
          naming = null;
          if (name !== undefined && name.trim() !== marker.name) {
            on.renameMarker(marker.id, name);
          }
          showMarkers();
        })
      );
    } else if (!isNaming) {
      node.naming = false;
      if (node.textContent !== marker.name) {
        node.textContent = marker.name;
      }
    }
  };

  const showMarkers = () => {
    const list = markers.get();
    const ids = new Set(list.map((each) => each.id));
    for (const [id, node] of markerNodes) {
      if (!ids.has(id)) {
        node.remove();
        markerNodes.delete(id);
      }
    }
    list.forEach((marker, index) => {
      let node = markerNodes.get(marker.id);
      if (!node) {
        node = makeMarkerNode(marker);
        markerNodes.set(marker.id, node);
      }
      node.marker = marker;
      node.setAttribute(
        "aria-label",
        `Marker ${marker.name}, ${transport.nameOf(marker.at)}`
      );
      Object.assign(node, { value: marker.at });
      showName(node, marker);
      // Moved only when the order changed: a node taken out and put back loses the focus.
      if (markerLane.children[index] !== node) {
        markerLane.insertBefore(node, markerLane.children[index] ?? null);
      }
    });
  };

  /** Writes what a fade's handle shows onto its element. */
  const dressCurve = (
    curve: HTMLElement,
    clip: ReturnType<typeof tracksOf>[number]["clips"][number],
    edge: "in" | "out",
    shape: FadeShape
  ) => {
    const view = fadeCurveView(edge, shape);
    for (const [name, value] of Object.entries(view.attrs)) {
      curve.setAttribute(name, value);
    }
    curve.setAttribute("aria-label", `${clip.name} fade ${edge} curve`);
    Object.assign(curve.style, { insetInlineEnd: "", insetInlineStart: "" });
    for (const [name, value] of Object.entries(view.style)) {
      curve.style.setProperty(name, value);
    }
  };

  /** One fade's handle: made, moved or taken away as the clip changes. The handlers read the shape held on the element, so a redraw only changes it. */
  const showCurve = (
    node: HTMLElement,
    clip: ReturnType<typeof tracksOf>[number]["clips"][number],
    edge: "in" | "out"
  ) => {
    const length = edge === "in" ? clip.value.fadeIn : clip.value.fadeOut;
    const shape: FadeShape =
      (edge === "in" ? clip.value.fadeInShape : clip.value.fadeOutShape) ??
      "linear";
    const held = node.querySelector<HTMLElement>(
      `:scope > [data-slot="timeline-clip-fade-curve"][data-edge="${edge}"]`
    );
    if (!(length > 0)) {
      held?.remove();
      return;
    }
    const curve = held ?? document.createElement("div");
    const shaped = curve as HTMLElement & { shape?: FadeShape };
    dressCurve(curve, clip, edge, shape);
    shaped.shape = shape;
    if (held) {
      return;
    }
    const change = (next: FadeShape, details: { source: string }) =>
      on.onFadeShape(clip.id, edge, next, details.source);
    curve.addEventListener("keydown", (event) =>
      fadeCurveKeyDown(event as KeyboardEvent, shaped.shape ?? "linear", change)
    );
    curve.addEventListener("pointerdown", (event) =>
      fadeCurvePointerDown(
        event as PointerEvent,
        shaped.shape ?? "linear",
        change
      )
    );
    node.append(curve);
  };

  const showCurves = (
    node: HTMLElement,
    clip: ReturnType<typeof tracksOf>[number]["clips"][number]
  ) => {
    showCurve(node, clip, "in");
    showCurve(node, clip, "out");
  };

  const showTracks = () => {
    const selection = sequence.selection();
    for (const track of tracksOf(sequence)) {
      const row = rows.get(track.id);
      if (!row) {
        continue;
      }
      row.track.height = layout.heightOf(track.id);
      const built = track.clips.map((clip) => clip.id).join("|");
      if (row.clips !== built) {
        row.clips = built;
        row.lane.replaceChildren(
          part("playhead", { class: wear.playhead }),
          ...track.clips.map((clip) => {
            const node = part(
              "clip",
              {
                "aria-label": `${track.label}, ${clip.name}`,
                class: wear.clip,
                clip: clip.id,
              },
              [
                part("clip-header", { class: wear.clipHeader, clip: clip.id }, [
                  tag("span", { class: "min-w-0 truncate" }, [clip.name]),
                ]),
                part("clip-fade-in", { class: wear.clipFade, clip: clip.id }),
                part("clip-fade-out", { class: wear.clipFade, clip: clip.id }),
                part("clip-trim-start", {
                  "aria-label": `${clip.name} start`,
                  class: wear.clipHandle,
                  clip: clip.id,
                }),
                part("clip-trim-end", {
                  "aria-label": `${clip.name} end`,
                  class: wear.clipHandle,
                  clip: clip.id,
                }),
                part("clip-fade-in-handle", {
                  "aria-label": `${clip.name} fade in`,
                  class: wear.clipFadeHandle,
                  clip: clip.id,
                }),
                part("clip-fade-out-handle", {
                  "aria-label": `${clip.name} fade out`,
                  class: wear.clipFadeHandle,
                  clip: clip.id,
                }),
              ]
            );
            return node;
          })
        );
      }
      for (const clip of track.clips) {
        const node = row.lane.querySelector(
          `audio-ui-timeline-clip[clip="${clip.id}"]`
        ) as (HTMLElement & Record<string, unknown>) | null;
        if (node) {
          node.value = clip.value;
          node.selected = selection.includes(clip.id);
          showCurves(node, clip);
        }
      }
      row.lane.style.backgroundImage =
        "repeating-linear-gradient(to right, var(--timeline-grid-color) 0 1px, transparent 1px 100%)";
      row.lane.style.backgroundSize = `calc(var(--timeline-unit) * ${axis.state().grid}) 100%`;
      row.mute.setAttribute(
        "aria-pressed",
        String(switches[track.id]?.mute.get() === true)
      );
      row.solo.setAttribute(
        "aria-pressed",
        String(switches[track.id]?.solo.get() === true)
      );
    }
  };

  const show = () => {
    showHead();
    showMarkers();
    showTracks();
  };
  const unbind = bindTimeAxis(timeline, axis, sequence.spec.step);
  show();
  const stops = [
    sequence.subscribe(show),
    markers.subscribe(show),
    layout.subscribe(show),
    transport.subscribe(show),
    axis.subscribe(show),
    ...Object.values(switches).flatMap((own) => [
      own.mute.subscribe(show),
      own.solo.subscribe(show),
    ]),
  ];

  const listen = (name: string, handler: (event: Event) => void) => {
    timeline.addEventListener(name, handler);
    return () => timeline.removeEventListener(name, handler);
  };
  const off = [
    listen("input", (event) => {
      const { detail } = event as Detail;
      transport.seek(detail.value, {
        reason: detail.reason,
        source: detail.source,
      });
    }),
    listen("clipchange", (event) => {
      const { detail } = event as Detail<{ clip: string }>;
      on.onClipChange(detail.value as never, {
        ...detail,
        cancel: cancelOf(event),
      });
    }),
    listen("clipcommit", (event) => {
      const { detail } = event as Detail<{
        clip: string;
        copy?: boolean;
        lane?: Element | null;
      }>;
      on.onClipCommitted(detail.value as never, detail);
    }),
    listen("clipremove", (event) => {
      const { detail } = event as Detail<{ clip: string }>;
      on.onClipRemove(detail.clip);
    }),
    listen("clipselect", (event) => {
      const { detail } = event as Detail<{ clip: string; event: PointerEvent }>;
      on.onClipSelected(detail);
    }),
    listen("markchange", (event) => {
      const { detail } = event as Detail<{ mark: string }>;
      on.onMarkMove(detail.mark.replace("marker-", ""), detail.value, {
        ...detail,
        cancel: cancelOf(event),
      });
    }),
    listen("rangechange", (event) => {
      const { detail } = event as Detail<object>;
      on.onLoopChange(
        detail.value as unknown as readonly [number, number],
        detail
      );
    }),
    listen("trackheightchange", (event) => {
      const { detail } = event as Detail<{ track: string }>;
      on.onResize(
        detail.track,
        detail.value as number | undefined,
        detail.source ?? "mouse"
      );
    }),
    listen("trackheightcommit", () => on.onResized()),
  ];
  timeline.addEventListener("pointerdown", (event) =>
    on.onLanePress(event.target as Element)
  );

  return {
    elements: { timeline },
    remove: () => {
      for (const stop of [...stops, ...off, unbind]) {
        stop();
      }
      frame.remove();
    },
  };
}
