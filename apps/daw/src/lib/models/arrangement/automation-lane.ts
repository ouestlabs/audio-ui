import type { Glyph } from "@audio-ui/icons";
import {
  addAutomation,
  arrowDown,
  arrowUp,
  automation as automationGlyph,
  check,
  clip,
  clipboard,
  copy,
  duplicate,
  minus,
  rotateCcw,
  scissors,
  shapes,
  simplify,
  sustain,
  trash,
  waveSawtooth,
  waveSine,
  waveSquare,
  waveTriangle,
} from "@audio-ui/icons/glyphs";
import { ariaKeyshortcuts, matchesShortcut } from "@ui-sdk/core";
import {
  levelAt,
  polylinePoints,
} from "@/components/audio-ui/envelope/geometry";
import { UNIT_PROPERTY } from "@/components/audio-ui/timeline/layout";
import type { ParameterDescriptor } from "@/lib/engine/device";
import {
  AUTOMATION_HEIGHT,
  type Automation,
  type AutomationLane,
  type AutomationShape,
  positionOfNumber,
  type StretchCommand,
  stepped,
  textOfNumber,
} from "../automation";
import {
  type DeviceParameterGroup,
  ofDevice,
  parametersIn,
} from "../chain/parameters";
import type { Source } from "../model";
import type { Selection } from "../selection";
import type { Item } from "../sequence";
import {
  automationLabel,
  automationLaneId,
  TRACK_HEIGHT,
  type Track,
  type Tracks,
} from "../tracks";
import type { Transport } from "../transport";
import {
  automationValueShortcuts,
  bindAutomationControls,
} from "./automation-control";
import {
  bindAutomationGestures,
  runStretch,
  stretchShortcuts,
} from "./automation-gestures";
import { hueOf } from "./clip-look";
import {
  heightStepOf,
  type KeysFor,
  nameBeside,
  revealTrack,
  sayKeys,
  watchRows,
} from "./gestures";
import {
  glyphOf,
  ITEM_CLASS,
  indicator,
  itemOf,
  make,
  POPUP_CLASS,
  placeOver,
  pointerMenu,
  separator,
} from "./menu-parts";

const SVG = "http://www.w3.org/2000/svg";
const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const HEADER = '[data-slot="timeline-track-header"]';
/** An automation lane's row, its track's id in `data-automation-of`. */
const AUTOMATION_ROW = "[data-automation-of]";
/** An automation lane's row's lane, where its line is: a right-click there opens the lane's menu too. */
const ROW_LANE = `${AUTOMATION_ROW} [data-timeline-lane]`;
/** The commands of a stretch selected, in the lane's menu: the clipboard's first, as on a clip. */
const STRETCH_ITEMS: readonly {
  glyph: Glyph;
  label: string;
  name: StretchCommand;
}[] = [
  { glyph: scissors, label: "Cut", name: "cut" },
  { glyph: copy, label: "Copy", name: "copy" },
  { glyph: clipboard, label: "Paste", name: "paste" },
  { glyph: duplicate, label: "Duplicate", name: "duplicate" },
  { glyph: trash, label: "Delete", name: "erase" },
];
/** The shapes a stretch selected can be given, in the lane's menu. */
const SHAPE_ITEMS: readonly {
  glyph: Glyph;
  label: string;
  name: AutomationShape;
}[] = [
  { glyph: waveSine, label: "Sine", name: "sine" },
  { glyph: waveTriangle, label: "Triangle", name: "triangle" },
  { glyph: waveSquare, label: "Square", name: "square" },
  { glyph: waveSawtooth, label: "Sawtooth", name: "sawtooth" },
  { glyph: arrowUp, label: "Ramp up", name: "rampUp" },
  { glyph: arrowDown, label: "Ramp down", name: "rampDown" },
];
/** Where a lane's line is drawn: an element the view leaves empty, the lane's id in it. */
const DRAWN = "[data-automation-lane]";
/** An automation lane's parameter in its header: the button that opens its menu and takes its keys. */
const AUTOMATION_LABEL = "[data-automation-label]";

/** The keys of an automation lane's header. */
export const automationShortcuts = {
  clear: "Mod+Delete Mod+Backspace",
  hide: "Delete Backspace",
} as const;

/**
 * An automation lane's row, the same in every view: as tall as a track can be
 * short, its line drawn by `bindAutomation` in the track's colour.
 */
export const AUTOMATION_ROW_CLASS =
  "relative h-16 w-max min-w-full shrink-0 border-foreground/20 border-b transition-opacity duration-150 motion-reduce:transition-none data-moving:opacity-30";

/** An automation lane's header: its track's colour bar, its parameter and its value at the position, under the track's name. */
export const AUTOMATION_HEADER_CLASS =
  "before:absolute before:inset-y-0 before:start-0 before:w-1 before:bg-[var(--track-color,transparent)] flex items-center gap-2 border-foreground/20 ps-[calc(2.125rem+var(--track-depth,0)*0.75rem)] pe-2 select-none";

/** An automation lane's parameter, the button that opens its menu: its focus ring goes around the header. */
export const AUTOMATION_NAME_CLASS =
  "min-w-0 flex-1 cursor-default truncate text-start text-muted-foreground text-xs outline-none after:pointer-events-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset hover:text-foreground aria-expanded:text-foreground";

/** The parameter's value at the position, which `bindAutomation` writes: a control dragged up and down, the value played by hand in the ink while the line is not heard (`data-overridden` on the row). */
export const AUTOMATION_VALUE_CLASS =
  "relative shrink-0 cursor-ns-resize touch-none rounded-xs px-0.5 text-muted-foreground text-xs tabular-nums outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring in-data-overridden:text-foreground";

/** The button of an automation lane's header that gives its line back, there only while a value played by hand is heard in its place. */
export const AUTOMATION_REENABLE_CLASS =
  "relative hidden size-6 min-w-6 px-0 in-data-overridden:inline-flex";

/** Where the line is drawn, inside its lane: a little in from its top and its bottom, so a point at either end shows whole; ringed while the keyboard's keys are on it (`data-keys`); grey while a value played by hand is heard in its place. */
export const AUTOMATION_LANE_CLASS =
  "pointer-events-none absolute inset-x-0 inset-y-2 data-keys:ring-3 data-keys:ring-ring/50 in-data-overridden:opacity-40 in-data-overridden:grayscale";

/** A track's first lane drawn over its clips: the line and its points above them, the rest of the clips' room left to them. */
const OVER_CLIPS = "[data-over-clips]";
const OVER_CLIPS_CLASS =
  "pointer-events-none absolute inset-x-0 top-(--clip-fade-top,1.25rem) bottom-1 z-30";

/** The button of a track's header that shows and hides its automation lanes, a ghost toggle as its fold is, marked while they are shown. */
export const AUTOMATION_TOGGLE_CLASS =
  "size-6 min-w-6 px-0 aria-expanded:bg-muted";

/** What a lane's line and points are drawn in: its track's colour, else the ink. */
const LINE_CLASS =
  "absolute inset-0 size-full overflow-visible fill-none stroke-(--automation-color) [stroke-width:1.5]";
const FILL_CLASS = "fill-(--automation-color) stroke-none opacity-10";
/** The line's wide stroke, which a press on the line takes: wider for a finger. */
const HIT_CLASS =
  "cursor-pointer stroke-transparent [pointer-events:stroke] [stroke-width:12] pointer-coarse:[stroke-width:24] in-data-drawing:cursor-crosshair";
/** A point: the waveform's flat square, filled while the keys are on it, its reach wider than it. */
const POINT_CLASS =
  "pointer-events-auto absolute size-2 -translate-1/2 cursor-grab border border-(--automation-color) bg-background after:absolute after:-inset-1.5 data-selected:bg-(--automation-color) in-data-[dragging]:cursor-grabbing in-data-drawing:cursor-crosshair";
/** The handle at the middle of a segment that rises or falls, which bends it: round, as the envelope's, ringed while it is dragged. */
const CURVE_CLASS =
  "pointer-events-auto absolute size-2.5 -translate-1/2 cursor-ns-resize rounded-full border border-(--automation-color) bg-background after:absolute after:-inset-1.5 hover:ring-4 hover:ring-ring/30 data-dragging:ring-4 data-dragging:ring-ring/30 pointer-coarse:after:-inset-3 in-data-drawing:cursor-crosshair";
/** The value written beside a point as it goes: over it, under it near the top, before it near the end. */
const READOUT_CLASS =
  "pointer-events-none absolute z-10 -mt-5 ml-2 whitespace-nowrap rounded-sm bg-foreground px-1 py-0.5 font-medium text-[0.625rem] text-background leading-none tabular-nums data-before:-ml-2 data-before:-translate-x-full data-under:mt-2";

/** Whether a track's automation lanes are shown under it now. */
export const showsAutomation = (
  track: Pick<Track, "automation" | "automationShown" | "folded">
) =>
  track.automationShown === true &&
  !track.folded &&
  (track.automation?.length ?? 0) > 0;

/** The button in a track's header that shows and hides its automation lanes: `data-automation-action`. */
export const automationToggle = (
  track: Pick<Track, "automation" | "automationShown" | "folded" | "name">
) => ({
  expanded: showsAutomation(track),
  label: `Automation of ${track.name}`,
});

/**
 * The automation lanes to draw after a lane of the rows, `lanes` the ids of
 * the lanes drawn in their order: a track's, once its own and its take lanes'
 * rows are drawn, while it shows them.
 */
export function automationAfter(
  lanes: readonly string[],
  index: number,
  tracks: Tracks,
  automation: Automation
): readonly AutomationLane[] {
  const id = lanes[index];
  const owner = id === undefined ? undefined : tracks.laneOf(id)?.track;
  const next = lanes[index + 1];
  if (
    !owner ||
    (next !== undefined && tracks.laneOf(next)?.track.id === owner.id)
  ) {
    return [];
  }
  // A drag carrying points onto a lane the track does not show: drawn while it goes on.
  const carried = automation.carriedOnto(owner.id);
  return [
    ...(showsAutomation(owner) ? automation.lanes(owner.id) : []),
    ...carried,
  ];
}

/** Polyline coordinates by steps, in a 100 by 100 view box: a switch's line, from each point's value to the next's. */
function steppedPoints(value: readonly { x: number; y: number }[]) {
  const [first] = value;
  if (!first) {
    return "";
  }
  const coordinate = (x: number, y: number) =>
    `${Math.round(x * 1e6) / 1e4},${Math.round((1 - y) * 1000) / 10}`;
  const coordinates = [coordinate(0, first.y)];
  let height = first.y;
  for (const point of value) {
    coordinates.push(coordinate(point.x, height), coordinate(point.x, point.y));
    height = point.y;
  }
  coordinates.push(coordinate(1, height));
  return coordinates.join(" ");
}

/** What a lane draws, made once and kept: its fill, its line and the stroke a press takes, its points' layer, and its range input. */
interface Drawn {
  curves: HTMLElement;
  fill: SVGPolygonElement;
  hit: SVGPolylineElement;
  input: HTMLInputElement;
  line: SVGPolylineElement;
  points: HTMLElement;
}

/** Writes the attributes that changed, `null` taking one away: what does not change touches nothing, a frame at a time. */
function written(element: Element, attributes: Record<string, string | null>) {
  for (const [name, value] of Object.entries(attributes)) {
    if (element.getAttribute(name) === value) {
      continue;
    }
    if (value === null) {
      element.removeAttribute(name);
    } else {
      element.setAttribute(name, value);
    }
  }
}

/**
 * The automation lanes of an arrangement, whatever draws it: a row each under
 * its track (`data-automation-of`), its header's button naming its parameter
 * (`data-automation-label`) and its value at the position
 * (`data-automation-value`), and an element left empty (`data-automation-lane`,
 * the lane's id) where its line is drawn: joined through the parameter's
 * travel, bent, by steps for a switch, its points the waveform's flat squares,
 * in the track's colour. The button of a track's header with
 * `data-automation-action` shows and hides them. The parameter's button, or a
 * right-click on the header, opens the lane's menu: the track's parameters to
 * choose from, those with points marked, a lane added, hidden or cleared, the
 * lanes hidden. On the button, Delete hides the lane, Mod with Delete clears
 * it, Up and Down go to the name beside, Left hides the lanes and goes back to
 * the track; over the whole row, Alt with plus or minus makes it a step taller
 * or shorter. `shortcuts` gives the commands other keys, the lanes'
 * (`automation`) and a stretch's (`stretch`); the menu says the tracks'
 * (`tracks`) for what their headers do too. Returns how to stop.
 */
export function bindAutomation(
  root: HTMLElement,
  models: {
    automation: Automation;
    selection: Selection;
    tracks: Tracks;
    transport: Transport;
  },
  place: { nameOf: (beat: number) => string; step: () => number },
  {
    automation: laneKeys = automationShortcuts,
    stretch: stretchKeys = stretchShortcuts,
    tracks: trackKeys = { automation: "A" },
  }: {
    automation?: KeysFor<typeof automationShortcuts>;
    stretch?: KeysFor<typeof stretchShortcuts>;
    tracks?: { readonly automation: string };
  } = {}
) {
  const { automation, selection, tracks, transport } = models;
  const gestures = bindAutomationGestures(
    root,
    { automation, selection },
    place,
    { stretch: stretchKeys }
  );
  const stopControls = bindAutomationControls(root, automation, () =>
    transport.beat()
  );
  const drawn = new WeakMap<HTMLElement, Drawn>();

  const laneIdOf = (target: Element | null | undefined) =>
    target
      ?.closest(AUTOMATION_ROW)
      ?.querySelector(DRAWN)
      ?.getAttribute("data-automation-lane") ?? undefined;
  const labelOf = (id: string | undefined) =>
    id === undefined
      ? null
      : (root
          .querySelector(`${DRAWN}[data-automation-lane="${CSS.escape(id)}"]`)
          ?.closest(AUTOMATION_ROW)
          ?.querySelector<HTMLElement>(AUTOMATION_LABEL) ?? null);
  /** The name of a track, by its id, to give it the keys. */
  const trackLabelOf = (id: string) =>
    root
      .querySelector(`[data-track="${CSS.escape(id)}"]`)
      ?.parentElement?.querySelector<HTMLElement>("[data-track-label]") ?? null;
  /** The keys go to a lane's parameter, or to its track's name when the lane is gone. */
  const keepFocus = (lane: string | undefined, track?: string) =>
    requestAnimationFrame(() => {
      const label =
        labelOf(lane) ?? (track === undefined ? null : trackLabelOf(track));
      if (label) {
        label.focus({ preventScroll: true });
        revealTrack(label);
      }
    });

  const drawnIn = (element: HTMLElement): Drawn => {
    const made = drawn.get(element);
    if (made?.line.isConnected) {
      return made;
    }
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", LINE_CLASS);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("viewBox", "0 0 100 100");
    const fill = document.createElementNS(SVG, "polygon");
    fill.setAttribute("class", FILL_CLASS);
    const line = document.createElementNS(SVG, "polyline");
    line.setAttribute("vector-effect", "non-scaling-stroke");
    const hit = document.createElementNS(SVG, "polyline");
    hit.setAttribute("class", HIT_CLASS);
    hit.setAttribute("data-automation-line", "");
    hit.setAttribute("vector-effect", "non-scaling-stroke");
    svg.appendChild(fill);
    svg.appendChild(line);
    svg.appendChild(hit);
    const curves = make("div", "absolute inset-0");
    curves.setAttribute("aria-hidden", "true");
    const points = make("div", "absolute inset-0");
    points.setAttribute("aria-hidden", "true");
    const readout = make("span", READOUT_CLASS);
    readout.setAttribute("aria-hidden", "true");
    readout.setAttribute("data-automation-readout", "");
    readout.hidden = true;
    const input = document.createElement("input");
    input.className = "sr-only";
    input.setAttribute("data-automation-input", "");
    Object.assign(input, { max: "1", min: "0", step: "any", type: "range" });
    element.replaceChildren(svg, curves, points, readout, input);
    const next = { curves, fill, hit, input, line, points };
    drawn.set(element, next);
    return next;
  };

  /** A layer's `index`th child, made with `className` when it is not there yet; the ones past `count` taken away. */
  const childAt = (layer: HTMLElement, index: number, className: string) => {
    const existing = layer.children[index] as HTMLElement | undefined;
    if (existing) {
      return existing;
    }
    const made = make("span", className);
    layer.appendChild(made);
    return made;
  };
  const trim = (layer: HTMLElement, count: number) => {
    while (layer.children.length > count) {
      layer.lastElementChild?.remove();
    }
  };

  /** A lane's points, or where a clip being dragged would carry them. */
  const lineShown = (lane: string): readonly Item[] =>
    automation.carrying(lane) ?? automation.points(lane);
  const paintLane = (element: HTMLElement) => {
    const lane = automation.laneOf(
      element.getAttribute("data-automation-lane") ?? ""
    );
    if (!lane) {
      return;
    }
    const { color } = lane.track;
    element.style.setProperty(
      "--automation-color",
      color ? hueOf(color) : "var(--foreground)"
    );
    const { curves, fill, hit, input, line, points } = drawnIn(element);
    input.setAttribute(
      "aria-label",
      automationLabel(lane.track, lane.parameter)
    );
    const length = Math.max(automation.length(), 1e-9);
    const list = lineShown(lane.id);
    const value = list.map((point) => ({
      ...(point.curve ? { curve: point.curve } : {}),
      x: point.start / length,
      y: positionOfNumber(lane.parameter, point.value ?? 0),
    }));
    const flat = [
      {
        x: 0,
        y: positionOfNumber(lane.parameter, automation.valueAt(lane.id, 0)),
      },
    ];
    const coordinates = stepped(lane.parameter)
      ? steppedPoints(value.length > 0 ? value : flat)
      : polylinePoints(value.length > 0 ? value : flat);
    line.setAttribute("points", coordinates);
    hit.setAttribute("points", coordinates);
    fill.setAttribute("points", `0,100 ${coordinates} 100,100`);
    for (const [index, point] of list.entries()) {
      const each = childAt(points, index, POINT_CLASS);
      each.setAttribute("data-automation-point", point.id);
      each.style.left = `calc(var(${UNIT_PROPERTY}) * ${point.start})`;
      each.style.top = `${(1 - (value[index]?.y ?? 0)) * 100}%`;
    }
    trim(points, list.length);
    // A handle at the middle of each segment that rises or falls, on the line: none where it jumps, two points at one place.
    const bends = stepped(lane.parameter)
      ? []
      : list.slice(0, -1).flatMap((from, index) => {
          const to = list[index + 1];
          const a = value[index];
          const b = value[index + 1];
          return to &&
            a &&
            b &&
            Math.abs(b.y - a.y) > 1e-6 &&
            to.start - from.start > 1e-6
            ? [
                {
                  at: (from.start + to.start) / 2,
                  height: levelAt(a, b, 0.5),
                  id: from.id,
                },
              ]
            : [];
        });
    for (const [index, bend] of bends.entries()) {
      const each = childAt(curves, index, CURVE_CLASS);
      each.setAttribute("data-automation-curve", bend.id);
      each.style.left = `calc(var(${UNIT_PROPERTY}) * ${bend.at})`;
      each.style.top = `${(1 - bend.height) * 100}%`;
    }
    trim(curves, bends.length);
  };

  /** The lanes drawn, each with its row and the value it reads out into, as the last paint found them: a frame of playback looks nothing up. */
  let readouts: { element: HTMLElement; out: Element; row: Element }[] = [];
  const findReadouts = () => {
    readouts = [...root.querySelectorAll<HTMLElement>(DRAWN)].flatMap(
      (element) => {
        const row = element.closest(AUTOMATION_ROW);
        const out = row?.querySelector("[data-automation-value]");
        return row && out ? [{ element, out, row }] : [];
      }
    );
  };

  /** Writes each lane's value at the position into its header, a text node's data and what changed of its control alone, and marks how its row plays (`data-hand`: line, override, writing, latched), `data-overridden` while its value played by hand is heard in place of its line. */
  const readOut = () => {
    const at = transport.beat();
    if (readouts.some(({ element }) => !element.isConnected)) {
      findReadouts();
    }
    for (const { element, out, row } of readouts) {
      const lane = automation.laneOf(
        element.getAttribute("data-automation-lane") ?? ""
      );
      if (!lane) {
        continue;
      }
      const number =
        automation.held(lane.id) ?? automation.valueAt(lane.id, at);
      const text = textOfNumber(lane.parameter, number);
      written(row, {
        "data-hand": automation.hand(lane.id),
        "data-overridden": automation.overridden(lane.id) ? "" : null,
      });
      written(out, {
        "aria-valuenow": String(
          Math.round(positionOfNumber(lane.parameter, number) * 100)
        ),
        "aria-valuetext": text,
      });
      const node = out.firstChild;
      if (node instanceof Text) {
        if (node.data !== text) {
          node.data = text;
        }
      } else {
        out.replaceChildren(text);
      }
    }
  };

  const keys = ariaKeyshortcuts(Object.values(laneKeys).join(" "));
  const valueKeys = ariaKeyshortcuts(automationValueShortcuts.value);
  /** A lane's value as a slider over its travel, named by its lane. */
  const sayValue = (element: HTMLElement) => {
    const lane = automation.laneOf(
      element.getAttribute("data-automation-lane") ?? ""
    );
    const out = element
      .closest(AUTOMATION_ROW)
      ?.querySelector("[data-automation-value]");
    if (!(lane && out)) {
      return;
    }
    written(out, {
      "aria-keyshortcuts": valueKeys,
      "aria-label": `${automationLabel(lane.track, lane.parameter)} value`,
      "aria-orientation": "vertical",
      "aria-valuemax": "100",
      "aria-valuemin": "0",
      role: "slider",
      tabindex: "0",
    });
  };
  /** Each track's first lane over its clips while the automation says so: an element of the lane's on the track's own lane, drawn and edited as the lane is. */
  /** Where each track's first lane goes over its clips, by the track's lane: none while it is not asked. */
  const overClipsWanted = () => {
    const wanted = new Map<Element, string>();
    if (!automation.overClipsShown()) {
      return wanted;
    }
    for (const track of tracks.get()) {
      const [first] = track.automation ?? [];
      const lane = root.querySelector(
        `[data-timeline-lane][data-track="${CSS.escape(track.id)}"]`
      );
      if (first && lane) {
        wanted.set(lane, automationLaneId(track.id, first));
      }
    }
    return wanted;
  };
  const placeOverClips = () => {
    const wanted = overClipsWanted();
    for (const over of root.querySelectorAll<HTMLElement>(OVER_CLIPS)) {
      const lane = over.parentElement;
      if (
        !(
          lane && wanted.get(lane) === over.getAttribute("data-automation-lane")
        )
      ) {
        over.remove();
      }
    }
    for (const [lane, id] of wanted) {
      if (!lane.querySelector(`:scope > ${OVER_CLIPS}`)) {
        const over = document.createElement("div");
        over.className = OVER_CLIPS_CLASS;
        over.setAttribute("data-automation-lane", id);
        over.setAttribute("data-over-clips", "");
        lane.appendChild(over);
      }
    }
  };

  const paint = () => {
    placeOverClips();
    for (const element of root.querySelectorAll<HTMLElement>(DRAWN)) {
      paintLane(element);
      sayValue(element);
    }
    for (const label of root.querySelectorAll(AUTOMATION_LABEL)) {
      label.setAttribute("aria-keyshortcuts", keys);
    }
    gestures.say();
    findReadouts();
    readOut();
  };
  /** Once a view has drawn what changed: a view may make a row anew, and what was drawn in it with it. */
  let painting = 0;
  const paintSoon = () => {
    cancelAnimationFrame(painting);
    painting = requestAnimationFrame(paint);
  };

  /** While the transport plays, the values at the position follow it, a frame at a time. */
  let following = 0;
  const follow = () => {
    readOut();
    following = transport.state().playing ? requestAnimationFrame(follow) : 0;
  };
  const heard = () => {
    if (transport.state().playing && following === 0) {
      following = requestAnimationFrame(follow);
    } else {
      readOut();
    }
  };

  const run = (
    command: "add" | "clear" | "hide" | "hideAll" | "reenable",
    lane: AutomationLane,
    source: Source
  ) => {
    const origin = { source };
    switch (command) {
      case "add": {
        const done = automation.add(undefined, lane.track.id, origin);
        const made = (done.lanes as string[] | undefined)?.[0];
        keepFocus(made ? automation.laneOf(made)?.id : lane.id);
        return;
      }
      case "clear":
        automation.clear(lane.id, origin);
        keepFocus(lane.id);
        return;
      case "reenable":
        automation.reenable(lane.id, origin);
        keepFocus(lane.id);
        return;
      case "hide": {
        const list = automation.lanes(lane.track.id);
        const at = list.findIndex((each) => each.id === lane.id);
        automation.hideLane(lane.id, origin);
        const beside = list[at + 1] ?? list[at - 1];
        keepFocus(
          beside && beside.id !== lane.id ? beside.id : undefined,
          lane.track.id
        );
        return;
      }
      default:
        automation.show(lane.track.id, false, origin);
        keepFocus(undefined, lane.track.id);
    }
  };

  // The lane's menu: its track's parameters to choose from, then what is done to the lane.
  let opened: AutomationLane | undefined;
  /** Once the menu has closed and given the focus back. */
  const later = (then: () => void) =>
    requestAnimationFrame(() => requestAnimationFrame(then));
  const {
    content,
    element: menu,
    openAt,
  } = pointerMenu("Automation lane", () => {
    const label = labelOf(opened?.id);
    label?.setAttribute("aria-expanded", "false");
    keepFocus(opened?.id, opened?.track.id);
  });
  /** Parameters to choose the lane's from, the one it shows checked. */
  const choosing = (nodes: readonly Node[] = []) => {
    const group = make("ui-menu-radio-group", "", nodes);
    group.addEventListener("valuechange", (event) => {
      event.stopPropagation();
      const lane = opened;
      const wanted = String(
        (event as CustomEvent<{ value: unknown }>).detail.value
      );
      if (lane && wanted !== lane.parameter.id) {
        automation.choose(lane.id, wanted, { source: "mouse" });
        opened = automation.laneOf({ parameter: wanted, track: lane.track.id });
      }
    });
    return group;
  };
  const choices = choosing();
  const items = {
    add: itemOf(
      { glyph: addAutomation, label: "Add automation lane" },
      "",
      "automation-add",
      () => later(() => opened && run("add", opened, "mouse"))
    ),
    clear: itemOf(
      { glyph: trash, label: "Clear automation" },
      laneKeys.clear,
      "automation-clear",
      () => later(() => opened && run("clear", opened, "mouse"))
    ),
    hide: itemOf(
      { glyph: minus, label: "Hide lane" },
      laneKeys.hide,
      "automation-hide",
      () => later(() => opened && run("hide", opened, "mouse"))
    ),
    reenable: itemOf(
      { glyph: rotateCcw, label: "Re-enable automation" },
      "",
      "automation-reenable",
      () => later(() => opened && run("reenable", opened, "mouse"))
    ),
    hideAll: itemOf(
      { glyph: automationGlyph, label: "Hide automation" },
      trackKeys.automation,
      "automation-hide-all",
      () => later(() => opened && run("hideAll", opened, "mouse"))
    ),
  };
  const stretchItems = new Map(
    STRETCH_ITEMS.map((each) => [
      each.name,
      itemOf(each, stretchKeys[each.name], `automation-${each.name}`, () =>
        later(() => {
          runStretch(automation, each.name, "mouse", selection);
          // The keys go on with the stretch, on the selection's band.
          root
            .querySelector<HTMLElement>(
              `${AUTOMATION_ROW} [data-slot="timeline-time-selection"][tabindex]`
            )
            ?.focus({ preventScroll: true });
        })
      ),
    ])
  );
  // Simplify, and the shapes, a turn per line of the grid, on the stretch selected.
  const simplifying = itemOf(
    { glyph: simplify, label: "Simplify" },
    "",
    "automation-simplify",
    () => later(() => automation.simplify({ source: "mouse" }))
  );
  const shaping = make("ui-menu-sub", "");
  const shapeTrigger = make("ui-menu-sub-trigger", ITEM_CLASS, [
    glyphOf(shapes),
    "Shape",
  ]);
  shaping.appendChild(shapeTrigger);
  shaping.appendChild(
    make(
      "ui-menu-sub-content",
      POPUP_CLASS,
      SHAPE_ITEMS.map((each) =>
        itemOf(each, "", `automation-shape-${each.name}`, () =>
          later(() => {
            const { range } = selection.get();
            const turns = range
              ? Math.max(1, Math.round((range[1] - range[0]) / place.step()))
              : 1;
            automation.shape(each.name, turns, { source: "mouse" });
          })
        )
      )
    )
  );
  // Over clips, a switch of every track: its first lane drawn over its clips too.
  const overClipping = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
    glyphOf(clip),
    "Show over clips",
    indicator(),
  ]);
  overClipping.setAttribute("value", "automation-over-clips");
  overClipping.addEventListener("checkedchange", (event) => {
    event.stopPropagation();
    automation.overClips(undefined, { reason: "press", source: "mouse" });
  });
  // Latch, every lane's switch: a control let go while it writes goes on writing.
  const latching = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
    glyphOf(sustain),
    "Latch",
    indicator(),
  ]);
  latching.setAttribute("value", "automation-latch");
  latching.addEventListener("checkedchange", (event) => {
    event.stopPropagation();
    automation.latch(undefined, { reason: "press", source: "mouse" });
  });
  // The menu's content is empty until here: its items, in order.
  content.replaceChildren(
    choices,
    separator(),
    ...stretchItems.values(),
    simplifying,
    shaping,
    separator(),
    items.add,
    items.hide,
    items.clear,
    items.reenable,
    separator(),
    latching,
    overClipping,
    items.hideAll
  );
  placeOver(root, menu);

  const automatedMark = () =>
    make("span", "ms-auto ps-6 text-muted-foreground text-xs", ["Automated"]);
  /** A parameter's item, by `name`, marked when it has points. */
  const choiceOf = (
    lane: AutomationLane,
    parameter: ParameterDescriptor,
    name: string
  ) => {
    const points = automation.points(
      automationLaneId(lane.track.id, parameter.id)
    );
    const choice = make("ui-menu-radio-item", `${ITEM_CLASS} pe-8`, [
      make("span", "", [name]),
      ...(points.length > 0 ? [automatedMark()] : []),
      make(
        "ui-menu-item-indicator",
        "absolute inset-e-2 flex size-4 items-center justify-center",
        [glyphOf(check)]
      ),
    ]);
    choice.setAttribute("value", parameter.id);
    choice.setAttribute("close-on-select", "");
    return choice;
  };
  /** A device's parameters, under its name, then the devices in it for a rack: marked when one of them all has points. */
  const deviceChoices = (
    lane: AutomationLane,
    group: DeviceParameterGroup
  ): HTMLElement => {
    const automated = parametersIn([group]).some(
      (parameter) =>
        automation.points(automationLaneId(lane.track.id, parameter.id))
          .length > 0
    );
    const own = choosing(
      group.parameters.map((parameter) =>
        choiceOf(
          lane,
          parameter,
          // Without the device's name, which its menu says.
          parameter.label.slice(group.name.length + 1)
        )
      )
    );
    Object.assign(own, { value: lane.parameter.id });
    return make("ui-menu-sub", "", [
      make("ui-menu-sub-trigger", ITEM_CLASS, [
        make("span", "", [group.name]),
        ...(automated ? [automatedMark()] : []),
      ]),
      make(
        "ui-menu-sub-content",
        `${POPUP_CLASS} max-h-(--available-height) overflow-y-auto`,
        [own, ...group.within.map((each) => deviceChoices(lane, each))]
      ),
    ]);
  };

  /** The parameters' items, the track's own, then a menu for each device, the lane's own checked, those with points marked. */
  const fillChoices = (lane: AutomationLane) => {
    const listed = new Set(lane.track.automation ?? []);
    choices.replaceChildren(
      ...tracks
        .parameters(lane.track)
        .filter((parameter) => !ofDevice(parameter.id))
        .map((parameter) => choiceOf(lane, parameter, parameter.label)),
      ...tracks
        .parameterGroups(lane.track)
        .map((group) => deviceChoices(lane, group))
    );
    Object.assign(choices, { value: lane.parameter.id });
    Object.assign(items.add, {
      disabled: tracks
        .parameters(lane.track)
        .every((parameter) => listed.has(parameter.id)),
    });
    Object.assign(items.clear, {
      disabled: automation.points(lane.id).length === 0,
    });
    Object.assign(items.reenable, {
      disabled: !automation.overridden(lane.id),
    });
    Object.assign(latching, { checked: automation.latched() });
    Object.assign(overClipping, { checked: automation.overClipsShown() });
    // What is done to a stretch, when the selection is on this lane.
    const can = selection.get().tracks.includes(lane.id)
      ? automation.available()
      : [];
    for (const [name, item] of stretchItems) {
      Object.assign(item, { disabled: !can.includes(name) });
    }
    Object.assign(simplifying, { disabled: !can.includes("erase") });
    Object.assign(shapeTrigger, { disabled: !can.includes("copy") });
  };

  const openMenu = (lane: AutomationLane, at: MouseEvent) => {
    opened = lane;
    fillChoices(lane);
    labelOf(lane.id)?.setAttribute("aria-expanded", "true");
    placeOver(root, menu);
    openAt(at);
  };
  /** The menu under the parameter's button, as a press on it opens it. */
  const openUnder = (label: HTMLElement, lane: AutomationLane) => {
    const box = label.getBoundingClientRect();
    openMenu(
      lane,
      new MouseEvent("contextmenu", { clientX: box.left, clientY: box.bottom })
    );
  };

  const press = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const toggle = target?.closest("[data-automation-action]");
    if (toggle) {
      const track = toggle
        .closest(HEADER)
        ?.parentElement?.querySelector("[data-track]")
        ?.getAttribute("data-track");
      automation.show(track ?? undefined, undefined, {
        source: event.detail === 0 ? "keyboard" : "mouse",
      });
      return;
    }
    const label = target?.closest<HTMLElement>(AUTOMATION_LABEL);
    const lane = automation.laneOf(laneIdOf(label));
    if (label && lane) {
      openUnder(label, lane);
    }
  };

  /** A right-click on a lane's line: the insert marker put there unless it is in the stretch selected, as on a track. */
  const placeAt = (row: Element, lane: AutomationLane, event: MouseEvent) => {
    const rect = row.getBoundingClientRect();
    const at = Math.min(
      automation.length(),
      Math.max(
        0,
        ((event.clientX - rect.left) / Math.max(rect.width, 1)) *
          automation.length()
      )
    );
    const { range, tracks: on } = selection.get();
    const inRange =
      range && on.includes(lane.id) && at >= range[0] && at <= range[1];
    if (!inRange) {
      selection.place(at, lane.id, { source: "mouse" });
    }
  };

  const open = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const lane = automation.laneOf(laneIdOf(target));
    const row = target?.closest(ROW_LANE);
    if (
      !(target && lane && (row || target.closest(HEADER))) ||
      target.closest(TYPED)
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (row) {
      placeAt(row, lane, event);
    }
    openMenu(lane, event);
  };

  /** The arrows on a lane's parameter: to the name beside, a track's, a take lane's or another lane's, and Left back to its track, the lanes hidden. */
  const arrowKey = (event: KeyboardEvent, lane: AutomationLane) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return false;
    }
    if (event.key === "ArrowLeft") {
      run("hideAll", lane, "keyboard");
      return true;
    }
    const by = ({ ArrowDown: 1, ArrowUp: -1 } as const)[
      event.key as "ArrowDown" | "ArrowUp"
    ];
    if (by === undefined) {
      return false;
    }
    const to = nameBeside(root, event.target as Element, by);
    if (to?.lane !== undefined) {
      selection.selectTrack(to.lane, event.shiftKey, {
        reason: "keyboard",
        source: "keyboard",
      });
    }
    to?.name.focus();
    return true;
  };

  /** Alt with plus or minus on a lane's row: the lanes selected, or this one when it is not among them, a step taller or shorter, each from its own height, one step of undo. */
  const heightKey = (event: KeyboardEvent, lane: AutomationLane) => {
    const by = heightStepOf(event);
    if (by === 0) {
      return false;
    }
    const origin = { reason: "keyboard", source: "keyboard" as const };
    const chosen = selection
      .get()
      .tracks.flatMap((id) => automation.laneOf(id) ?? []);
    tracks.begin(origin);
    for (const each of chosen.some(({ id }) => id === lane.id)
      ? chosen
      : [lane]) {
      automation.resize(
        each.id,
        (each.height ?? AUTOMATION_HEIGHT) + by * TRACK_HEIGHT.step,
        origin
      );
    }
    tracks.end();
    return true;
  };

  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (!target?.closest(AUTOMATION_ROW) || target.closest(TYPED)) {
      return;
    }
    const lane = automation.laneOf(laneIdOf(target));
    if (!lane) {
      return;
    }
    // Over the whole row its height, on its parameter its own keys too.
    let taken = heightKey(event, lane);
    if (!(taken || target.closest(AUTOMATION_LABEL))) {
      return;
    }
    taken ||= arrowKey(event, lane);
    if (!taken && matchesShortcut(event, laneKeys.clear)) {
      run("clear", lane, "keyboard");
      taken = true;
    } else if (!taken && matchesShortcut(event, laneKeys.hide)) {
      run("hide", lane, "keyboard");
      taken = true;
    }
    if (taken) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const said = [sayKeys(root, laneKeys), sayKeys(root, stretchKeys)];
  root.addEventListener("click", press);
  root.addEventListener("keydown", key, true);
  root.addEventListener("contextmenu", open, true);
  paint();
  const stops = [
    automation.subscribe(paintSoon),
    transport.subscribe(heard),
    watchRows(root, paint),
    ...said,
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
    gestures.stop();
    stopControls();
    cancelAnimationFrame(painting);
    cancelAnimationFrame(following);
    root.removeEventListener("click", press);
    root.removeEventListener("keydown", key, true);
    root.removeEventListener("contextmenu", open, true);
    menu.remove();
    for (const lane of root.querySelectorAll(DRAWN)) {
      lane.replaceChildren();
    }
  };
}
