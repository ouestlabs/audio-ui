import { glyphs } from "@audio-ui/icons";
import "@/components/audio-ui/timeline/web";
import "@/components/audio-ui/transport/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import { timelineParts } from "@/lab/look/timeline";
import { toggleVariants } from "@/components/ui/toggle";
import {
  ARRANGEMENT,
  COLUMN_CLASS,
  FRAME_CLASS,
  HEADER_CLASS,
} from "@/lab/experiments/arrangement/arrangement.model";
import type { ClipEditor } from "@/lib/clip-editor";
import { mountClipPanel } from "@/lab/experiments/arrangement/clip-panel.web";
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
import { glyphOf } from "@/lib/models/arrangement/menu-parts";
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
import type { GridModel } from "@/lib/models/grid";
import type { Marker, Markers } from "@/lib/models/markers";
import type { Meter } from "@/lib/models/meter";
import type { Parameter } from "@/lib/models/parameter";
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
import {
  type LoopModel,
  positionSourceOf,
  type Transport,
} from "@/lib/models/transport";
import type { View } from "@/lib/models/view";
import { bindParameter, bindTimeAxis } from "@/lib/models/web";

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
  trackScrollbar: timelineParts["timeline-track-scrollbar"],
  viewport: cn(
    timelineParts["timeline-viewport"],
    "scrollbar-none flex flex-1 flex-col [&::-webkit-scrollbar]:hidden"
  ),
};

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

/** Sets a colour an element is drawn in, or takes it off, beside the styles its part writes. */
const paint = (node: HTMLElement, property: string, hue: string | undefined) =>
  hue
    ? node.style.setProperty(property, hue)
    : node.style.removeProperty(property);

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
  const frame = tag("div", { class: "h-full w-full" });
  const timeline = tag("audio-ui-timeline", {
    class: wear.root,
    duration: String(ARRANGEMENT.length),
    "data-slot": "timeline-root",
  }) as HTMLElement & Record<string, unknown>;
  const viewport = part("viewport", { class: wear.viewport });

  /** A row of the head: its label, then its lanes. */
  const headRow = (corner: HTMLElement[], lanes: Element[]) => {
    const cell = tag(
      "div",
      { class: cn(HEADER_CLASS, HEAD_CORNER_CLASS) },
      corner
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
    class: cn(wear.region, LOOP_CLASS),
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
  // The meter's changes over the ruler, after their bars' numbers, and the start's in the corner: drawn by their binding
  const meterLane = tag("div", { class: "absolute inset-0" });
  const meterStart = tag("div", { class: METER_START_CLASS });
  ruler.append(part("bar-ticks", { class: wear.ticks }), meterLane);
  const gridName = tag("div", {
    class: "flex grow border-b",
    "data-grid-menu": "",
  });

  // The loop and the markers, in one band over the ruler: the loop last, as the markers are put in by their index
  const markerLane = part(
    "lane",
    {
      "aria-label": "Loop and markers",
      class:
        "h-5 select-none whitespace-nowrap border-b text-foreground text-xs",
    },
    [region]
  );
  markerLane.addEventListener("dblclick", (event) =>
    on.onMarkerLaneDoubleClick(event, {
      length: meter.length(),
      step: axis.snapStep(sequence.spec.step),
    })
  );
  viewport.append(headRow([gridName, meterStart], [markerLane, ruler]));

  // The track rows: one made when its track comes, kept while it stays, put in the tracks' order by `showTracks`
  type Row = {
    /** A take lane's button that plays it alone. */
    audition?: HTMLElement;
    clips: string;
    header: HTMLElement;
    label: HTMLElement;
    lane: HTMLElement;
    /** A take lane's edge, which resizes it. */
    resize?: HTMLElement;
    /** A track's own, which a take lane has none of: its fold, its edge, its switches, and its take lanes' and automation lanes' buttons. */
    own?: {
      automation: HTMLElement;
      fold: HTMLElement;
      resize: HTMLElement;
      switches: HTMLElement[];
      takes: HTMLElement;
    };
    track: HTMLElement & Record<string, unknown>;
  };
  const rows = new Map<string, Row>();
  /** A track's row, its header written as the React one: its fold, its name, and mute, solo and arm, which `bindTracks` presses. */
  const makeRow = (id: string): Row => {
    const fold = tag(
      "button",
      {
        class: cn(
          toggleVariants({ size: "sm", variant: "ghost" }),
          FOLD_CLASS,
          "size-6 min-w-6 px-0"
        ),
        "data-slot": "toggle",
        "data-track-action": "fold",
        type: "button",
      },
      [glyphOf(glyphs.chevronRight)]
    );
    const label = tag("button", {
      class: TRACK_NAME_CLASS,
      "data-track-label": "",
      type: "button",
    });
    const switches = headerSwitches({ id, name: "" }).map((each) =>
      tag(
        "button",
        {
          class: cn(
            toggleVariants({ size: "sm", variant: "outline" }),
            "size-6 min-w-6 px-0",
            each.tone
          ),
          "data-slot": "toggle",
          "data-track-action": each.action,
          type: "button",
        },
        ["glyph" in each ? glyphOf(each.glyph) : each.text]
      )
    );
    // Shown while the track has take lanes.
    const toggle = tag(
      "button",
      {
        class: cn(
          toggleVariants({ size: "sm", variant: "ghost" }),
          TAKES_TOGGLE_CLASS
        ),
        "data-slot": "toggle",
        "data-take-action": "toggle",
        hidden: "",
        type: "button",
      },
      [glyphOf(glyphs.takes)]
    );
    const shows = tag(
      "button",
      {
        class: cn(
          toggleVariants({ size: "sm", variant: "ghost" }),
          AUTOMATION_TOGGLE_CLASS
        ),
        "data-automation-action": "toggle",
        "data-slot": "toggle",
        type: "button",
      },
      [glyphOf(glyphs.automation)]
    );
    const header = part("track-header", { class: wear.trackHeader }, [
      fold,
      label,
      toggle,
      shows,
      ...switches,
    ]);
    const lane = part("lane", { class: wear.lane, "data-track": id });
    const resize = part("track-resize-handle", {
      class: wear.resize,
      track: id,
    });
    const track = part("track", { role: "group", track: id }, [
      header,
      lane,
      resize,
    ]) as HTMLElement & Record<string, unknown>;
    Object.assign(track, {
      maxHeight: TRACK_HEIGHT.max,
      minHeight: TRACK_HEIGHT.min,
      step: TRACK_HEIGHT.step,
    });
    return {
      clips: "",
      header,
      label,
      lane,
      own: { automation: shows, fold, resize, switches, takes: toggle },
      track,
    };
  };
  /** A take lane's row, as the React one: its header with its name, which `bindTakes` presses, and its lane. */
  const makeTakeRow = (id: string): Row => {
    const label = tag("button", {
      class: TAKE_NAME_CLASS,
      "data-take-label": "",
      type: "button",
    });
    const audition = tag(
      "button",
      {
        class: cn(
          toggleVariants({ size: "sm", variant: "outline" }),
          AUDITION_CLASS
        ),
        "data-slot": "toggle",
        "data-take-action": "audition",
        type: "button",
      },
      [glyphOf(glyphs.headphones)]
    );
    const header = part(
      "track-header",
      { class: cn(timelineParts["timeline-track-header"], TAKE_HEADER_CLASS) },
      [label, audition]
    );
    const lane = part("lane", { class: wear.lane, "data-track": id });
    const resize = part("track-resize-handle", {
      class: wear.resize,
      track: id,
    });
    const track = part(
      "track",
      { class: TAKE_ROW_CLASS, role: "group", track: id },
      [header, lane, resize]
    ) as HTMLElement & Record<string, unknown>;
    Object.assign(track, {
      maxHeight: TRACK_HEIGHT.max,
      minHeight: TRACK_HEIGHT.min,
      step: TRACK_HEIGHT.step,
    });
    return { audition, clips: "", header, label, lane, resize, track };
  };

  /** An automation lane's row, as the React one: its header with its parameter and its value at the position, and its lane, which `bindAutomation` draws the line in. */
  const makeAutomationRow = (id: string): Row => {
    const label = tag("button", {
      "aria-haspopup": "menu",
      class: AUTOMATION_NAME_CLASS,
      "data-automation-label": "",
      type: "button",
    });
    const header = part(
      "track-header",
      {
        class: cn(
          timelineParts["timeline-track-header"],
          AUTOMATION_HEADER_CLASS
        ),
      },
      [
        label,
        tag("span", {
          class: AUTOMATION_VALUE_CLASS,
          "data-automation-value": "",
        }),
        tag(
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
          [glyphOf(glyphs.rotateCcw)]
        ),
      ]
    );
    const lane = part("lane", { class: wear.lane }, [
      part("playhead", { class: wear.playhead }),
      tag("div", { class: AUTOMATION_LANE_CLASS, "data-automation-lane": id }),
    ]);
    const resize = part("track-resize-handle", {
      class: wear.resize,
      track: id,
    });
    const track = part(
      "track",
      { class: AUTOMATION_ROW_CLASS, role: "group", track: id },
      [header, lane, resize]
    ) as HTMLElement & Record<string, unknown>;
    Object.assign(track, {
      maxHeight: TRACK_HEIGHT.max,
      minHeight: TRACK_HEIGHT.min,
      step: TRACK_HEIGHT.step,
    });
    return { clips: "", header, label, lane, resize, track };
  };

  // The scrollbar, under the rows
  const scrollRow = tag("div", { class: "flex shrink-0 items-stretch" }, [
    tag("div", {
      class: cn(HEADER_CLASS, "relative shrink-0"),
      "data-add-track": "",
    }),
    part("scrollbar", { "aria-label": "Scroll", class: wear.scrollbar }, [
      part("scroll-thumb", { class: wear.scrollThumb }),
    ]),
  ]);

  // Under the last track, the headers' column and the grid go on down to the time
  const underLane = part("lane", { class: wear.lane }, [
    part("playhead", { class: wear.playhead }),
  ]);
  const underRow = tag(
    "div",
    { class: UNDER_TRACKS_CLASS, "data-under-tracks": "" },
    [tag("div", { class: cn(HEADER_CLASS, COLUMN_CLASS) }), underLane]
  );
  // The time, under the tracks, at the transport's tempo
  const timeRow = tag(
    "div",
    {
      class:
        "sticky bottom-0 z-40 mt-auto flex w-max min-w-full shrink-0 border-foreground/20 border-t bg-background",
    },
    [
      tag("div", { class: cn(HEADER_CLASS, COLUMN_CLASS) }),
      part("lane", { class: "h-5 flex-1 border-b-0" }, [
        part("time-ticks", { class: wear.ticks }),
        part("playhead", { class: wear.playhead }),
      ]),
    ]
  );
  viewport.append(underRow, timeRow);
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
  const bar = transportOptionsOf(transport, meter, recording);
  const transportBar = tag("audio-ui-transport", {
    automatable: "",
    countable: "",
    extra: "Tempo and volume",
    metronomable: "",
    punchable: "",
    recordable: "",
    shortcuts: Object.entries(transportSwitchKeys)
      .map(([slot, key]) => `${slot}: ${key}`)
      .join("; "),
  }) as HTMLElement & Record<string, unknown>;
  const {
    onAutomationArmChange,
    onCountInChange,
    onLoopChange,
    onMetronomeChange,
    onPunchChange,
    onRecordingChange,
    ...barOptions
  } = bar.options;
  Object.assign(transportBar, barOptions, bar.held());
  const fieldOf = (parameter: Parameter) =>
    parameterField(parameter.label, {
      unit: (parameter.descriptor as { unit?: string }).unit,
    });
  const tempoField = fieldOf(transport.tempo);
  const volumeField = fieldOf(volume);
  transportBar.append(
    tag(
      "div",
      { class: "flex items-center gap-3 @max-sm/transport:flex-col" },
      [
        tag("div", { class: "w-44" }, [tempoField]),
        tag("div", { class: "w-44" }, [volumeField]),
      ]
    )
  );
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
  const onBarRecord = (event: Event) => {
    const details = asked(event);
    onRecordingChange(details.value, details);
  };
  transportBar.addEventListener("recordingchange", onBarRecord);
  transportBar.addEventListener("metronomechange", (event) => {
    const details = asked(event);
    onMetronomeChange(details.value, details);
  });
  transportBar.addEventListener("countinchange", (event) => {
    const details = asked(event);
    onCountInChange(details.value, details);
  });
  transportBar.addEventListener("automationarmchange", (event) => {
    const details = asked(event);
    onAutomationArmChange(details.value, details);
  });
  frame.setAttribute("class", cn(FRAME_CLASS, "min-h-0 w-full flex-1"));
  // The arrangement is the models' to the agent; the clip view's sound is its waveform's.
  frame.setAttribute("data-agent-hidden", "");
  // The clip view under the arrangement, out of it: its keys are its own.
  const panel = mountClipPanel({
    clips,
    clipView,
    editor,
    sequence,
    sources,
    transport,
  });
  const shell = tag("div", { class: "flex h-full w-full flex-col" }, [
    barRow,
    frame,
    panel.element,
  ]);
  into.append(shell);

  /** What the models say, written onto the elements: values as properties, and lanes rebuilt only when what they hold changed. */
  const showHead = () => {
    const { loop, punch } = transport.state();
    Object.assign(region, { value: [loop.start, loop.end] });
    region.className = cn(
      wear.region,
      LOOP_CLASS,
      loop.on ? "" : LOOP_OFF_CLASS
    );
    region.toggleAttribute("data-punch-in", punch.in);
    region.toggleAttribute("data-punch-out", punch.out);
    Object.assign(timeline, {
      duration: meter.length(),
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
  const showClip = (
    lane: Element,
    clip: Clip,
    chosen: boolean,
    state: Track,
    /** How far its edges reach in what it plays: none while it loops. */
    reach: number | undefined
  ) => {
    const node = lane.querySelector<
      HTMLElement & { selected: boolean; value: Clip["value"] }
    >(`audio-ui-timeline-clip[clip="${clip.id}"]`);
    if (!node) {
      return;
    }
    node.value = clip.value;
    node.selected = chosen;
    Object.assign(node, { reversed: clip.reversed, sourceLength: reach });
    node.toggleAttribute("data-muted", clip.muted);
    paint(
      node,
      "--primary",
      clipLook({ ...clip, color: clipColorOn(clip, state) }).style["--primary"]
    );
  };

  /** A row, a track's, a take lane's or an automation lane's, made when it comes, put after the head's row at its place: moved only when the order changed, as a row taken out and put back loses the focus. */
  const rowAt = (
    id: string,
    index: number,
    kind: "automation" | "take" | "track"
  ) => {
    let row = rows.get(id);
    if (!row) {
      const make = {
        automation: makeAutomationRow,
        take: makeTakeRow,
        track: makeRow,
      }[kind];
      row = make(id);
      rows.set(id, row);
    }
    const at = viewport.children[index + 1] ?? underRow;
    if (at !== row.track) {
      viewport.insertBefore(row.track, at);
    }
    return row;
  };

  /** A line every step of the grid, from the lane's own unit so it follows the zoom. */
  const showGrid = (lane: HTMLElement) => {
    lane.style.backgroundImage =
      "repeating-linear-gradient(to right, var(--timeline-grid-color) 0 1px, transparent 1px 100%)";
    lane.style.backgroundSize = `calc(var(--timeline-unit) * ${axis.state().lines}) 100%`;
  };

  /** Writes a take lane's row: its name, and its track's colour. */
  const showTake = (row: Row, take: Take, owner: Track) => {
    row.track.height = take.height;
    row.track.setAttribute("aria-label", takeLabel(owner, take));
    row.resize?.setAttribute("aria-label", `${takeLabel(owner, take)} height`);
    row.track.setAttribute("data-take-of", owner.id);
    paint(row.header, "--track-color", trackLook(owner)["--track-color"]);
    if (row.label.textContent !== take.name) {
      row.label.textContent = take.name;
    }
    const alone = auditionToggle(owner, take);
    row.track.toggleAttribute("data-auditioned", alone.pressed);
    row.audition?.setAttribute("aria-label", alone.label);
    row.audition?.setAttribute("aria-pressed", String(alone.pressed));
    row.audition?.toggleAttribute("data-pressed", alone.pressed);
  };

  /** Writes an automation lane's row: its parameter, and its track's colour. */
  const showAutomation = (row: Row, lane: AutomationLane) => {
    const label = `${lane.track.name}, ${lane.parameter.label}`;
    row.track.height = lane.height;
    row.track.setAttribute("aria-label", label);
    row.resize?.setAttribute("aria-label", `${label} height`);
    row.track.setAttribute("data-automation-of", lane.track.id);
    paint(row.header, "--track-color", trackLook(lane.track)["--track-color"]);
    if (row.label.textContent !== lane.parameter.label) {
      row.label.textContent = lane.parameter.label;
    }
  };

  /** Writes a track's row from what the tracks hold: its height, its name, its colour, its fold and its switches. */
  const showRow = (row: Row, state: Track) => {
    if (!row.own) {
      return;
    }
    const {
      automation: shows,
      fold,
      resize,
      switches,
      takes: toggle,
    } = row.own;
    const folded = state.folded === true;
    row.track.height = rowHeight(state);
    row.track.setAttribute("class", rowClass(state));
    row.track.setAttribute("aria-label", state.name);
    row.track.toggleAttribute("data-folded", folded);
    // Not heard, or a take of it heard alone.
    row.track.toggleAttribute(
      "data-silent",
      !own.heard(state.id) || playedLane(state) !== state.id
    );
    paint(row.header, "--track-color", trackLook(state)["--track-color"]);
    row.label.setAttribute("aria-description", trackKindLabel(state));
    if (row.label.textContent !== state.name) {
      row.label.textContent = state.name;
    }
    fold.setAttribute("aria-expanded", String(!folded));
    fold.setAttribute("aria-label", `Fold ${state.name}`);
    const shown = takesToggle(state);
    toggle.hidden = !shown;
    toggle.setAttribute("aria-expanded", String(shown?.expanded === true));
    toggle.setAttribute("aria-label", shown?.label ?? "");
    const showing = automationToggle(state);
    shows.setAttribute("aria-expanded", String(showing.expanded));
    shows.setAttribute("aria-label", showing.label);
    headerSwitches(state).forEach((each, index) => {
      const button = switches[index];
      button?.setAttribute("aria-label", each.label);
      button?.setAttribute("aria-pressed", String(each.pressed));
      button?.toggleAttribute("data-pressed", each.pressed);
    });
    resize.setAttribute("aria-label", `${state.name} height`);
    // A folded track has no edge to drag.
    if (folded) {
      resize.remove();
    } else if (!resize.isConnected) {
      row.track.append(resize);
    }
  };

  /** A lane's clips, made anew only when what they hold changed: their names, or their lane's. */
  const showClips = (
    row: Row,
    track: ReturnType<typeof tracksOf>[number],
    /** The lane's name: its track's, or its take lane's. */
    label: string
  ) => {
    const built = [
      label,
      ...track.clips.map((clip) => `${clip.id} ${clipLook(clip).title}`),
    ].join("|");
    if (row.clips !== built) {
      row.clips = built;
      row.lane.replaceChildren(
        part("playhead", { class: wear.playhead }),
        ...track.clips.map((clip) => {
          const node = part(
            "clip",
            {
              "aria-label": `${label}, ${clipLook(clip).title}`,
              class: `${wear.clip} ${CLIP_LOOK_CLASS}`,
              clip: clip.id,
            },
            [
              tag("div", {
                class: CLIP_CONTENT_CLASS,
                "data-clip-content": clip.id,
              }),
              tag("div", {
                class: CLIP_TURNS_CLASS,
                "data-clip-turns": clip.id,
              }),
              part("clip-header", { class: wear.clipHeader, clip: clip.id }, [
                tag(
                  "span",
                  {
                    class: wear.clipTitle,
                    "data-slot": "timeline-clip-title",
                  },
                  [clipLook(clip).title]
                ),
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
  };

  const showTracks = () => {
    const selection = sequence.selection();
    const reaches = reachesOf(sequence.get(), sources);
    // Each lane shown, a track's or one of its take lanes'.
    const shown = tracksOf(sequence).flatMap((track) => {
      const owned = own.laneOf(track.id);
      return owned ? [{ owned, track }] : [];
    });
    // A track's automation lanes after its own row and its take lanes'.
    const laneIds = shown.map(({ track }) => track.id);
    const lanes = shown.flatMap((_, index) =>
      automationAfter(laneIds, index, own, automation).map((lane) => ({
        after: index,
        lane,
      }))
    );
    const ids = new Set([...laneIds, ...lanes.map(({ lane }) => lane.id)]);
    for (const [id, row] of rows) {
      if (!ids.has(id)) {
        row.track.remove();
        rows.delete(id);
      }
    }
    let place = 0;
    shown.forEach(({ owned, track }, index) => {
      const { take, track: state } = owned;
      const row = rowAt(track.id, place, take ? "take" : "track");
      place += 1;
      if (take) {
        showTake(row, take, state);
      } else {
        showRow(row, state);
      }
      showClips(row, track, take ? takeLabel(state, take) : state.name);
      for (const clip of track.clips) {
        showClip(
          row.lane,
          clip,
          selection.includes(clip.id),
          state,
          reaches.get(clip.id)
        );
      }
      showGrid(row.lane);
      for (const { lane } of lanes.filter((each) => each.after === index)) {
        const drawn = rowAt(lane.id, place, "automation");
        place += 1;
        showAutomation(drawn, lane);
        showGrid(drawn.lane);
      }
    });
    showGrid(underLane);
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
      points: () => snapPointsOf(sequence, markers),
      step: () => axis.snapStep(sequence.spec.step),
    }
  );
  const stops = [
    bindParameter(tempoField, transport.tempo, "field"),
    bindParameter(volumeField, volume, "field"),
    bindLocators(frame, markers, transport),
    bindViewKeys(frame, view),
    bindGrid(frame, grid, axis, automation),
    bindClips(frame, {
      clips,
      kinds: { clip: sources.kindOf, lane: own.kindOf },
      selection: selected,
      sequence,
      time,
    }),
    bindTracks(frame, {
      automation,
      selection: selected,
      sequence,
      takes,
      tracks: own,
    }),
    bindTakes(
      frame,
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
    bindClipContent(frame, { sequence, sources, tracks: own, view }),
    bindRecordingTake(frame, recording),
    bindTransportKeys(frame, { meter, recording, transport }),
    // Whether it records, not each block of the take: that is drawn by its binding.
    whenRecordingChanges(recording, () =>
      Object.assign(transportBar, bar.held())
    ),
    bindClipView(shell, clipView),
    panel.stop,
    bindAutomation(
      frame,
      { automation, selection: selected, tracks: own, transport },
      {
        nameOf: meter.nameOf,
        step: () => axis.snapStep(sequence.spec.step),
      }
    ),
    bands.stop,
    bindMeterLane(
      meterLane,
      { meter, transport },
      { step: () => axis.snapStep(sequence.spec.step) },
      meterStart
    ),
    meter.subscribe(show),
    sequence.subscribe(show),
    markers.subscribe(show),
    transport.subscribe(show),
    view.subscribe(show),
    axis.subscribe(show),
    own.subscribe(show),
    // A drag carrying points onto a lane its track does not show: drawn while it goes on.
    automation.subscribe((change) => {
      if (change.reason === "carry") {
        showTracks();
      }
    }),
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
    listen("regioncommit", () => on.onLoopCommit()),
    listen("trackheightchange", (event) => {
      const { detail } = event as Detail<{ event?: Event; track: string }>;
      on.onResize(detail.track, detail.value as number | undefined, detail);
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
