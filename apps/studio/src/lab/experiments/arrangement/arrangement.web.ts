import "@/components/audio-ui/timeline/web";
import "@/components/audio-ui/transport/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import { FADE_HANDLE_CLASS } from "@/components/audio-ui/timeline/core/fade-curve";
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
import type { Marker, Markers } from "@/models/markers";
import type { Meter } from "@/models/meter";
import type { Parameter } from "@/models/parameter";
import type { Selection } from "@/models/selection";
import { type Sequence, tracksOf } from "@/models/sequence";
import { positionSourceOf, type Transport } from "@/models/transport";
import type { View } from "@/models/view";
import { bindParameter, bindTimeAxis } from "@/models/web";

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

const LIMITS = { height: 64, maxHeight: 240, minHeight: 48, step: 8 };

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
  const frame = tag("div", { class: "h-full w-full" });
  const timeline = tag("audio-ui-timeline", {
    class: wear.root,
    duration: String(ARRANGEMENT.length),
    "data-slot": "timeline-root",
  }) as HTMLElement & Record<string, unknown>;
  const viewport = part("viewport", { class: wear.viewport });

  /** A row of the head: its label, then its lanes. */
  const headRow = (title: HTMLElement, lanes: Element[]) => {
    const cell = tag(
      "div",
      {
        class: cn(
          HEADER_CLASS,
          "sticky left-0 z-20 flex min-h-6 shrink-0 items-center self-stretch border-foreground/20 border-e bg-background ps-3 text-muted-foreground text-xs tabular-nums"
        ),
      },
      [title]
    );
    return tag(
      "div",
      {
        class:
          "sticky top-0 z-40 flex w-max min-w-full shrink-0 border-foreground/20 border-b bg-background",
      },
      [cell, tag("div", { class: "flex min-w-0 flex-1 flex-col" }, lanes)]
    );
  };
  // The loop row
  const region = part("region", {
    "aria-label": "Loop",
    class: wear.region,
    region: "loop",
  }) as HTMLElement & Record<string, unknown>;
  region.append(
    tag("span", {
      "aria-hidden": "true",
      class:
        "bg-primary pointer-events-none absolute start-0 bottom-0 h-0.5 w-[calc(var(--timeline-unit)*var(--timeline-length))] @min-[4rem]/range:hidden",
      "data-slot": "timeline-region-extent",
    }),
    part("region-start", {
      "aria-label": "Loop start",
      class: wear.regionHandle,
      region: "loop",
    }),
    part("region-end", {
      "aria-label": "Loop end",
      class: wear.regionHandle,
      region: "loop",
    })
  );
  // The ruler row: its numbers follow the zoom
  const ruler = part("ruler", {
    "aria-label": "Position",
    class: wear.ruler,
  }) as HTMLElement & Record<string, unknown>;
  ruler.getAriaValueText = transport.nameOf;
  ruler.append(part("bar-ticks", { class: wear.ticks }));
  const gridName = tag("div", { "data-grid-menu": "" });

  // The loop and the markers, in one band over the ruler: the loop last, as the markers are put in by their index
  const markerLane = part(
    "lane",
    {
      "aria-label": "Loop and markers",
      class:
        "h-5 select-none whitespace-nowrap border-b-0 text-foreground text-xs",
    },
    [region]
  );
  markerLane.addEventListener("dblclick", (event) =>
    on.onMarkerLaneDoubleClick(event, {
      length: ARRANGEMENT.length,
      step: axis.snapStep(sequence.spec.step),
    })
  );
  const meterLane = tag("div", { class: "absolute inset-0" });
  const meterRow = part(
    "lane",
    {
      "aria-label": "Signatures and tempi",
      class: "h-5 select-none border-b-0 text-xs",
    },
    [meterLane]
  );
  viewport.append(headRow(gridName, [markerLane, meterRow, ruler]));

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
    });
    const track = part(
      "track",
      { "aria-label": lane.label, class: wear.track, track: lane.id },
      [
        part("track-header", { class: cn(wear.trackHeader, HEADER_CLASS) }, [
          tag("span", { class: "flex-1 truncate font-medium text-sm" }, [
            lane.label,
          ]),
          mute,
          solo,
        ]),
        clipLane,
        part("track-resize-handle", {
          "aria-label": `${lane.label} height`,
          class: wear.resize,
          track: lane.id,
        }),
      ]
    ) as HTMLElement & Record<string, unknown>;
    Object.assign(track, {
      maxHeight: LIMITS.maxHeight,
      minHeight: LIMITS.minHeight,
      step: LIMITS.step,
    });
    rows.set(lane.id, { clips: "", lane: clipLane, mute, solo, track });
    viewport.append(track);
  }

  // The scrollbar, under the rows
  const scrollRow = tag("div", { class: "flex shrink-0 items-stretch" }, [
    tag("span", {
      "aria-hidden": "true",
      class: cn(HEADER_CLASS, "shrink-0 border-y border-e bg-muted"),
    }),
    part("scrollbar", { "aria-label": "Scroll", class: wear.scrollbar }, [
      part("scroll-thumb", { class: wear.scrollThumb }),
    ]),
  ]);

  // The time, under the tracks, at the transport's tempo
  const timeRow = tag(
    "div",
    {
      class:
        "sticky bottom-0 z-40 mt-auto flex w-max min-w-full shrink-0 border-foreground/20 border-t bg-background",
    },
    [
      tag("div", {
        class: cn(
          HEADER_CLASS,
          "sticky left-0 z-20 shrink-0 border-foreground/20 border-e bg-background"
        ),
      }),
      part("lane", { class: "h-5 flex-1 border-b-0" }, [
        part("time-ticks", { class: wear.ticks }),
        part("playhead", { class: wear.playhead }),
      ]),
    ]
  );
  viewport.append(timeRow);
  timeline.append(
    tag("div", { class: "flex min-h-0 flex-1" }, [
      viewport,
      part("track-scrollbar", { class: wear.trackScrollbar }),
    ]),
    scrollRow
  );
  Object.assign(timeline, { source: positionSourceOf(transport) });
  frame.append(timeline);
  // The transport bar: the primitive's element over the models, its loop and punch held by the transport.
  const bar = transportOptionsOf(transport, meter, ARRANGEMENT.length);
  const transportBar = tag("audio-ui-transport", {
    extra: "Tempo",
    punchable: "",
  }) as HTMLElement & Record<string, unknown>;
  const { onLoopChange, onPunchChange, ...barOptions } = bar.options;
  Object.assign(transportBar, barOptions, bar.held());
  const tempoField = parameterField(transport.tempo.label, {
    unit: (transport.tempo.descriptor as { unit?: string }).unit,
  });
  transportBar.append(tag("div", { class: "w-44" }, [tempoField]));
  const barRow = tag(
    "div",
    {
      class: "flex shrink-0 items-center border-b bg-background px-3 py-2",
      "data-agent-hidden": "",
    },
    [transportBar]
  );
  const asked = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: never;
    }>;
    return {
      ...detail,
      cancel: () => event.preventDefault(),
    };
  };
  const onBarLoop = (event: Event) => {
    const details = asked(event);
    onLoopChange(details.value, details);
  };
  const onBarPunch = (event: Event) => {
    const details = asked(event);
    onPunchChange(details.value, details);
  };
  transportBar.addEventListener("loopchange", onBarLoop);
  transportBar.addEventListener("punchchange", onBarPunch);
  frame.setAttribute("class", "@container min-h-0 w-full flex-1");
  const shell = tag("div", { class: "flex h-full w-full flex-col" }, [
    barRow,
    frame,
  ]);
  into.append(shell);

  /** What the models say, written onto the elements: values as properties, and lanes rebuilt only when what they hold changed. */
  const showHead = () => {
    const { loop, punch } = transport.state();
    Object.assign(region, { value: [loop.start, loop.end] });
    region.className = cn(wear.region, loop.on ? "" : LOOP_OFF_CLASS);
    region.toggleAttribute("data-punch-in", punch.in);
    region.toggleAttribute("data-punch-out", punch.out);
    Object.assign(timeline, {
      snapPoints: axis.grid().snap ? snapPointsOf(sequence, markers) : [],
      signatures: meter.get().signatures,
      tempi: meter.get().tempi,
      tempo: transport.state().bpm,
    });
  };

  let naming: string | null = null;
  type MarkerNode = HTMLElement & { marker?: Marker; naming?: boolean };
  const markerNodes = new Map<string, MarkerNode>();

  /** A marker's element, made once: its handlers read the marker it holds now, so a change never rebuilds it and the focus stays. */
  const makeMarkerNode = (marker: Marker) => {
    const node = part("mark", {
      class: cn(wear.mark, wear.markMovable),
      "data-marker": marker.id,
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

  type Clip = ReturnType<typeof tracksOf>[number]["clips"][number];
  const showClip = (lane: Element, clip: Clip, chosen: boolean) => {
    const node = lane.querySelector<
      HTMLElement & { selected: boolean; value: Clip["value"] }
    >(`audio-ui-timeline-clip[clip="${clip.id}"]`);
    if (!node) {
      return;
    }
    node.value = clip.value;
    node.selected = chosen;
    node.toggleAttribute("data-muted", clip.muted);
    const hue = clipLook(clip).style["--primary"];
    if (hue) {
      node.style.setProperty("--primary", hue);
    } else {
      node.style.removeProperty("--primary");
    }
  };

  const showTracks = () => {
    const selection = sequence.selection();
    for (const track of tracksOf(sequence)) {
      const row = rows.get(track.id);
      if (!row) {
        continue;
      }
      const sized = layout.get()[track.id];
      row.track.height = sized;
      row.track.setAttribute(
        "class",
        sized === undefined ? wear.track : wear.trackSized
      );
      const built = track.clips
        .map((clip) => `${clip.id} ${clipLook(clip).title}`)
        .join("|");
      if (row.clips !== built) {
        row.clips = built;
        row.lane.replaceChildren(
          part("playhead", { class: wear.playhead }),
          ...track.clips.map((clip) => {
            const node = part(
              "clip",
              {
                "aria-label": `${track.label}, ${clipLook(clip).title}`,
                class: `${wear.clip} ${CLIP_LOOK_CLASS}`,
                clip: clip.id,
              },
              [
                part("clip-header", { class: wear.clipHeader, clip: clip.id }, [
                  tag("span", { class: "min-w-0 truncate" }, [
                    clipLook(clip).title,
                  ]),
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
        showClip(row.lane, clip, selection.includes(clip.id));
      }
      row.lane.style.backgroundImage =
        "repeating-linear-gradient(to right, var(--timeline-grid-color) 0 1px, transparent 1px 100%)";
      row.lane.style.backgroundSize = `calc(var(--timeline-unit) * ${axis.state().lines}) 100%`;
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
    Object.assign(transportBar, bar.held());
    const wanted = view.asked();
    if (wanted && timeline.reveal !== wanted) {
      Object.assign(timeline, { reveal: wanted });
    }
    showHead();
    showMarkers();
    showTracks();
    // The lanes are made anew when their clips change: what is selected is put back in them.
    bands?.show();
  };
  let bands: ReturnType<typeof bindSelection> | undefined;
  const unbind = bindTimeAxis(timeline, axis, sequence.spec.step);
  show();
  bands = bindSelection(
    frame,
    { meter, selection: selected },
    {
      length: ARRANGEMENT.length,
      points: () => snapPointsOf(sequence, markers),
      step: () => axis.snapStep(sequence.spec.step),
    }
  );
  const stops = [
    bindParameter(tempoField, transport.tempo, "field"),
    bindLocators(frame, markers, transport),
    bindViewKeys(frame, view),
    bindGrid(frame, grid, axis),
    bindClips(frame, { clips, selection: selected, sequence }),
    bands.stop,
    bindMeterLane(
      meterLane,
      { meter, transport },
      {
        length: ARRANGEMENT.length,
        step: () => axis.snapStep(sequence.spec.step),
      }
    ),
    meter.subscribe(show),
    sequence.subscribe(show),
    markers.subscribe(show),
    layout.subscribe(show),
    transport.subscribe(show),
    view.subscribe(show),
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
      const { detail } = event as Detail<{ value: readonly [number, number] }>;
      view.report(detail.value);
    }),
    listen("regionchange", (event) => {
      const { detail } = event as Detail<{ value: readonly [number, number] }>;
      on.onLoopChange(detail.value, detail);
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

  return {
    elements: { timeline },
    remove: () => {
      for (const stop of [...stops, ...off, unbind]) {
        stop();
      }
      shell.remove();
    },
  };
}
