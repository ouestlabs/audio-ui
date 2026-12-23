import type { Glyph } from "@audio-ui/icons";
import {
  addLane,
  arrowDown,
  arrowUp,
  copyToTrack,
  duplicate,
  headphones,
  pencil,
  takes as takesGlyph,
  trash,
} from "@audio-ui/icons/glyphs";
import {
  announce,
  ariaKeyshortcuts,
  bindDrag,
  matchesShortcut,
} from "@ui-sdk/core";
import { bypassesGrid, snapMove } from "@/registry/primitives/grid";
import {
  LENGTH_PROPERTY,
  OFFSET_PROPERTY,
  UNIT_PROPERTY,
} from "@/registry/primitives/timeline/layout";
import type { Automation } from "../automation";
import type { ModelChange, Source } from "../model";
import type { Selection } from "../selection";
import type { Sequence } from "../sequence";
import type { CompEdge, Takes } from "../takes";
import { type Take, TRACK_HEIGHT, type Track, type Tracks } from "../tracks";
import { type KeysFor, sayKeys } from "../transport/keys";
import { hueOf } from "./clip-look";
import {
  HEIGHT_SHORTCUTS,
  heightStepOf,
  nameBeside,
  nameField,
  revealTrack,
  watchRows,
} from "./gestures";
import { itemOf, make, placeOver, pointerMenu, separator } from "./menu-parts";
import { gridLineFrom } from "./selection-gestures";
import { trackShortcuts } from "./track-gestures";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
/** Two places closer than this are one, in beats. */
const NEAR = 1e-6;
const LANE = "[data-track]";
const HEADER = '[data-slot="timeline-track-header"]';
/** A take lane's row, its track's id in `data-take-of`. */
const TAKE_ROW = "[data-take-of]";
/** A take lane's name in its header: the button that takes its keys. */
const TAKE_LABEL = "[data-take-label]";
/** A track's name, or a take lane's. */
const LABELS = "[data-track-label], [data-take-label]";
/** What of a clip has keys of its own: its edges and its fades' handles. */
const HANDLES =
  '[data-slot^="timeline-clip-trim"], [data-slot^="timeline-clip-fade"]';
/** The edge between two pieces of a comp, on the take lanes they play from. */
const EDGE = "[data-take-edge]";
/** What of a clip moves it or has keys of its own, and an edge of a comp: a press there comps nothing, in the draw mode too. */
const CLIP_OWN = `[data-slot="timeline-clip-header"], ${HANDLES}, ${EDGE}`;

/** What a take lane's header and its menu do. */
type Command =
  | "audition"
  | "comp"
  | "down"
  | "duplicate"
  | "hide"
  | "insert"
  | "remove"
  | "removeAll"
  | "removeUnused"
  | "rename"
  | "up";

/** The keys of a take lane's header. */
export const takeShortcuts = {
  audition: "T",
  down: "Mod+ArrowDown",
  duplicate: "Mod+D",
  remove: "Delete Backspace",
  rename: "F2",
  up: "Mod+ArrowUp",
} as const;

/** The keys of the comp over the lanes: Enter puts what is selected on take lanes into their tracks, Mod with Up and Down the take lane before or after. */
export const compShortcuts = {
  comp: "Enter",
  next: "Mod+ArrowDown",
  previous: "Mod+ArrowUp",
} as const;

/**
 * A take lane's row, the same in every view: as tall as the shortest track,
 * its clips paler but where its track plays them, which `bindTakes` draws in
 * the track's colour (`data-take-played`).
 */
export const TAKE_ROW_CLASS =
  "relative h-12 w-max min-w-full shrink-0 border-foreground/20 border-b transition-opacity duration-150 motion-reduce:transition-none data-moving:opacity-30 [&_[data-slot=timeline-clip]]:opacity-55 data-auditioned:[&_[data-slot=timeline-clip]]:opacity-100";

/** A take lane's header: its track's colour bar, its name under the track's. */
export const TAKE_HEADER_CLASS =
  "before:absolute before:inset-y-0 before:start-0 before:w-1 before:bg-[var(--track-color,transparent)] flex items-center border-foreground/20 ps-[calc(2.125rem+var(--track-depth,0)*0.75rem)] pe-2 select-none";

/** A take lane's name, the button that takes its keys: its focus ring goes around the header. */
export const TAKE_NAME_CLASS =
  "min-w-0 flex-1 cursor-default truncate text-start text-muted-foreground text-xs outline-none after:pointer-events-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset aria-pressed:text-foreground";

/** What a track plays from a take, over the take's clips, in the track's colour. */
const PLAYED_CLASS =
  "pointer-events-none absolute inset-y-0 z-20 border-(--take-color) border-t-2 bg-(--take-color)/30";

/**
 * An edge between two pieces of a comp, on the band of each take lane it
 * ends or starts: a line in the track's colour, a step wide to the pointer.
 */
const EDGE_CLASS =
  "absolute inset-y-0 z-30 w-2 -translate-x-1/2 cursor-ew-resize touch-none outline-none after:absolute after:inset-y-0 after:start-1/2 after:w-0.5 after:-translate-x-1/2 after:bg-(--take-color) focus-visible:after:w-1 focus-visible:after:bg-ring";

/** The keys of an edge of a comp: a grid step earlier or later. */
export const edgeShortcuts = {
  earlier: "ArrowLeft",
  later: "ArrowRight",
} as const;

/** The button of a track's header that shows and hides its take lanes, a ghost toggle as its fold is, marked while they are shown. */
export const TAKES_TOGGLE_CLASS = "size-6 min-w-6 px-0 aria-expanded:bg-muted";

/**
 * The button of a take lane's header that plays it alone in place of its
 * track's lane (`data-take-action="audition"`), the same in every view: an
 * outline toggle, tinted as solo once pressed. Its row is `data-auditioned`
 * then, its clips drawn whole, and its track's row `data-silent`.
 */
export const AUDITION_CLASS =
  "size-6 min-w-6 px-0 data-pressed:border-[color-mix(in_oklab,var(--solo,oklch(0.6_0.19_255))_55%,transparent)] data-pressed:bg-[color-mix(in_oklab,var(--solo,oklch(0.6_0.19_255))_22%,transparent)]";

/** What a take lane's audition button says: its name and whether it is pressed. */
export const auditionToggle = (
  track: Pick<Track, "audition">,
  take: Pick<Take, "id" | "name">
) => ({
  label: `Audition ${take.name}`,
  pressed: track.audition === take.id,
});

/** The button in a track's header that shows and hides its take lanes, there while it has some: `data-take-action`. */
export const takesToggle = (
  track: Pick<Track, "folded" | "name" | "takes" | "takesShown">
) =>
  (track.takes?.length ?? 0) > 0
    ? {
        expanded: track.takesShown === true && !track.folded,
        label: `Take lanes of ${track.name}`,
      }
    : undefined;

const ITEMS: readonly ({
  glyph: Glyph;
  label: string;
  name: Command;
} | null)[] = [
  {
    glyph: copyToTrack,
    label: "Copy to track",
    name: "comp",
  },
  { glyph: headphones, label: "Audition", name: "audition" },
  null,
  {
    glyph: pencil,
    label: "Rename",
    name: "rename",
  },
  { glyph: duplicate, label: "Duplicate", name: "duplicate" },
  { glyph: arrowUp, label: "Move up", name: "up" },
  { glyph: arrowDown, label: "Move down", name: "down" },
  { glyph: trash, label: "Delete", name: "remove" },
  null,
  { glyph: addLane, label: "Insert take lane", name: "insert" },
  { glyph: takesGlyph, label: "Hide take lanes", name: "hide" },
  {
    glyph: trash,
    label: "Delete unused take lanes",
    name: "removeUnused",
  },
  { glyph: trash, label: "Delete all take lanes", name: "removeAll" },
];

/**
 * The take lanes of an arrangement, whatever draws it: their headers, a row
 * each with `data-take-of` its track's id and its name's button
 * (`data-take-label`); the button of a track's header with `data-take-action`
 * that shows and hides them. A press on a take lane's header selects its
 * lane, Shift every lane to it and Cmd or Ctrl that one too; its name takes
 * the keys (`takeShortcuts`: F2 names it, Delete deletes it, Mod+D duplicates
 * it, Mod with Up and Down moves it, Up and Down go to the lane beside, Left
 * hides the take lanes) and a double-click names it; a right-click opens its
 * menu. Over the lanes, Enter copies what is selected on take lanes into their
 * tracks, Mod with Up and Down puts the take lane before or after in place
 * (`compShortcuts`). What each track plays from a take is drawn in it. In
 * the automation's draw mode (`B`), a take lane is a pencil: a drag on it
 * selects time as it does elsewhere and comps it into its track on release,
 * a press with no drag comps the clip under it whole; a clip's title bar and
 * handles keep their own presses. Where two pieces of a comp meet, the bands
 * of their takes have an edge (`data-take-edge`): a drag moves it, on the
 * grid unless Cmd or Ctrl is held, one step of undo, and focused, the left
 * and right arrows move it by a grid step (`edgeShortcuts`). A take lane's
 * height is its own (`Take.height`): Alt with plus or minus on its name or
 * over its lane makes the take lanes meant a step taller or shorter; its
 * edge, the timeline's resize handle, goes through the arrangement's
 * `onResize`. `shortcuts` gives the commands other keys, the take lanes'
 * (`takes`) and the comp's (`comp`); the menu says the tracks' (`tracks`) for
 * what their headers do too. Returns how to stop.
 */
export function bindTakes(
  root: HTMLElement,
  models: {
    /** Whose draw mode makes a drag on a take lane a comp. */
    automation?: Pick<Automation, "drawing" | "subscribe">;
    selection: Selection;
    sequence: Sequence;
    takes: Takes;
    tracks: Tracks;
  },
  place: {
    /** What an edge says of its place: bars and beats. */
    nameOf?: (beat: number) => string;
    /** The grid an edge goes by, in beats. */
    step: () => number;
  } = { step: () => models.sequence.spec.step },
  {
    comp: compKeys = compShortcuts,
    takes: takeKeys = takeShortcuts,
    tracks: trackKeys = trackShortcuts,
  }: {
    comp?: KeysFor<typeof compShortcuts>;
    takes?: KeysFor<typeof takeShortcuts>;
    tracks?: KeysFor<typeof trackShortcuts>;
  } = {}
) {
  const { automation, selection, sequence, takes, tracks } = models;

  const laneIn = (row: Element | null | undefined) =>
    row?.querySelector(LANE)?.getAttribute("data-track") ?? undefined;
  /** The take lane a target is in, by its id. */
  const takeAt = (target: Element | null) => laneIn(target?.closest(TAKE_ROW));
  const labelOf = (lane: string | undefined) =>
    lane === undefined
      ? null
      : (root
          .querySelector(`${LANE}[data-track="${CSS.escape(lane)}"]`)
          ?.parentElement?.querySelector<HTMLElement>(LABELS) ?? null);
  /** The keys go to a lane's name, or stay over the arrangement when it is gone. */
  const keepFocus = (lane: string | undefined) =>
    requestAnimationFrame(() => {
      const label = labelOf(lane);
      if (label) {
        label.focus({ preventScroll: true });
        revealTrack(label);
      } else if (!root.contains(document.activeElement)) {
        root
          .querySelector<HTMLElement>('[aria-label="Insert marker"]')
          ?.focus({ preventScroll: true });
      }
    });

  /** The lanes selected: those of the clips selected, else the ones the time selection runs through. */
  const selectedLanes = () => {
    const chosen = new Set(sequence.selection());
    return chosen.size > 0
      ? sequence
          .get()
          .filter((item) => chosen.has(item.id))
          .map((item) => item.lane)
      : selection.get().tracks;
  };
  /** The take lanes meant: the selected ones when the header's is one of them, else its own. */
  const meant = (target: Element | null) => {
    const own = takeAt(target);
    const chosen = selectedLanes().filter(
      (lane) => tracks.laneOf(lane)?.take !== undefined
    );
    return own === undefined || chosen.includes(own) ? chosen : [own];
  };
  const trackOfTake = (lane: string | undefined) =>
    lane === undefined ? undefined : tracks.laneOf(lane)?.track;

  /** The take lanes selected when last drawn. */
  let marked: string | undefined;
  const mark = () => {
    const chosen = new Set(selectedLanes());
    const said = [...chosen].join("|");
    if (said === marked) {
      return;
    }
    marked = said;
    for (const row of root.querySelectorAll(TAKE_ROW)) {
      const on = chosen.has(laneIn(row) ?? "");
      const name = row.querySelector(TAKE_LABEL);
      name?.setAttribute("aria-pressed", String(on));
      name?.parentElement?.toggleAttribute("data-selected", on);
    }
  };

  /** What is drawn in a take lane with `attribute`, as many as `count` at least, each made by `made`. */
  const drawnIn = (
    lane: HTMLElement,
    attribute: string,
    count: number,
    made: () => HTMLElement
  ) => {
    const drawn = [...lane.children].filter((each) =>
      each.hasAttribute(attribute)
    ) as HTMLElement[];
    while (drawn.length < count) {
      const each = made();
      each.setAttribute(attribute, "");
      each.style.left = `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`;
      lane.appendChild(each);
      drawn.push(each);
    }
    return drawn;
  };
  const band = () => {
    const each = make("div", PLAYED_CLASS);
    each.setAttribute("aria-hidden", "true");
    each.style.width = `calc(var(${UNIT_PROPERTY}) * var(${LENGTH_PROPERTY}))`;
    return each;
  };
  const edgeHandle = () => {
    const each = make("div", EDGE_CLASS);
    each.setAttribute("role", "slider");
    each.setAttribute("tabindex", "0");
    each.setAttribute(
      "aria-keyshortcuts",
      ariaKeyshortcuts(Object.values(edgeShortcuts).join(" "))
    );
    return each;
  };

  /** The edges of a track's comp a take lane has: where a piece from it ends, and where one starts. */
  const edgesOn = (track: Track, take: string) =>
    takes
      .edges(track.id)
      .flatMap((edge) => [
        ...(edge.before === take ? [{ edge, side: "end" as const }] : []),
        ...(edge.after === take ? [{ edge, side: "start" as const }] : []),
      ]);
  const takeName = (track: Track, id: string) =>
    track.takes?.find((take) => take.id === id)?.name ?? id;

  /** Draws an edge of a comp on a handle. */
  const showEdge = (
    handle: HTMLElement,
    track: Track,
    { edge, side }: ReturnType<typeof edgesOn>[number]
  ) => {
    handle.setAttribute("data-take-edge", side);
    handle.setAttribute("data-at", String(edge.at));
    handle.style.setProperty(
      OFFSET_PROPERTY,
      String(side === "end" ? edge.end : edge.at)
    );
    handle.setAttribute(
      "aria-label",
      `Edge between ${takeName(track, edge.before)} and ${takeName(track, edge.after)}`
    );
    handle.setAttribute("aria-valuemin", String(edge.earliest));
    handle.setAttribute("aria-valuemax", String(edge.latest));
    handle.setAttribute("aria-valuenow", String(edge.at));
    const said = place.nameOf?.(edge.at);
    if (said) {
      handle.setAttribute("aria-valuetext", said);
    }
  };

  /** Draws in a take lane what its track plays from it, and the edges of its comp there, in the track's colour. */
  const paintLane = (lane: HTMLElement) => {
    const owned = tracks.laneOf(lane.getAttribute("data-track") ?? "");
    const take = owned?.take;
    const color = owned?.track.color;
    const hue = color ? hueOf(color) : "var(--primary)";
    const stretches = take
      ? (takes.played(owned.track.id).get(take.id) ?? [])
      : [];
    const bands = drawnIn(lane, "data-take-played", stretches.length, band);
    for (const [index, each] of bands.entries()) {
      const stretch = stretches[index];
      if (stretch) {
        each.style.setProperty(OFFSET_PROPERTY, String(stretch[0]));
        each.style.setProperty(
          LENGTH_PROPERTY,
          String(stretch[1] - stretch[0])
        );
        each.style.setProperty("--take-color", hue);
      } else {
        each.remove();
      }
    }
    const met = take ? edgesOn(owned.track, take.id) : [];
    const handles = drawnIn(lane, "data-take-edge", met.length, edgeHandle);
    for (const [index, handle] of handles.entries()) {
      const each = met[index];
      if (each && owned) {
        showEdge(handle, owned.track, each);
        handle.style.setProperty("--take-color", hue);
      } else {
        handle.remove();
      }
    }
  };
  /** Draws what each track plays from its take lanes in them. */
  const paint = () => {
    for (const lane of root.querySelectorAll<HTMLElement>(
      `${TAKE_ROW} ${LANE}`
    )) {
      paintLane(lane);
    }
  };
  /** Once a view has drawn what changed: a view may make a lane's clips anew, and what was drawn in it with them. */
  let painting = 0;
  const paintSoon = () => {
    cancelAnimationFrame(painting);
    painting = requestAnimationFrame(paint);
  };

  const rename = (lane: string | undefined) => {
    const name = labelOf(lane);
    const owned = lane === undefined ? undefined : tracks.laneOf(lane);
    if (!(name && owned?.take && name.matches(TAKE_LABEL))) {
      return;
    }
    const { take } = owned;
    const host = make("span", "contents");
    name.insertAdjacentElement("afterend", host);
    name.hidden = true;
    nameField(
      host,
      take.name,
      (wanted) => {
        host.remove();
        name.hidden = false;
        if (wanted?.trim() && wanted.trim() !== take.name) {
          takes.rename(take.id, wanted, { source: "keyboard" });
        }
        keepFocus(take.id);
      },
      "Take lane name",
      "min-w-0 flex-1 border-0 bg-transparent p-0 text-xs outline-none"
    );
  };

  const run = (command: Command, lanes: readonly string[], source: Source) => {
    const origin = { source };
    const [first] = lanes;
    const track = trackOfTake(first)?.id;
    switch (command) {
      case "rename":
        rename(first);
        return;
      case "comp":
        takes.comp(undefined, undefined, undefined, origin);
        break;
      case "audition":
        takes.audition([...lanes], undefined, origin);
        break;
      case "duplicate":
        takes.duplicate([...lanes], origin);
        // The copy takes the keys.
        keepFocus(selection.get().head.track);
        return;
      case "remove":
        takes.remove([...lanes], origin);
        keepFocus(selection.get().head.track);
        return;
      case "up":
      case "down":
        takes.move([...lanes], command, origin);
        break;
      case "insert":
        takes.insert(track, origin);
        keepFocus(selection.get().head.track);
        return;
      case "hide":
        takes.show(track, false, origin);
        keepFocus(track);
        return;
      default:
        takes.removeAll(track, command === "removeUnused", origin);
        keepFocus(selection.get().head.track);
        return;
    }
    keepFocus(first);
  };

  /** Once the menu has closed and given the focus back, so a name's field keeps it. */
  const later = (then: () => void) =>
    requestAnimationFrame(() => requestAnimationFrame(then));
  let opened: string | undefined;
  const { content, element, openAt } = pointerMenu("Take lane", () =>
    keepFocus(opened)
  );
  /** The keys an item says: its own, the comp's or the tracks'. */
  const itemKeys: Partial<Record<Command, string>> = {
    ...takeKeys,
    comp: compKeys.comp,
    hide: trackKeys.takes,
    insert: trackKeys.insertTake,
  };
  const items = new Map<Command, HTMLElement>();
  for (const each of ITEMS) {
    if (!each) {
      content.appendChild(separator());
      continue;
    }
    const item = itemOf(
      each,
      itemKeys[each.name] ?? "",
      `take-${each.name}`,
      () => later(() => run(each.name, meant(labelOf(opened)), "mouse"))
    );
    items.set(each.name, item);
    content.appendChild(item);
  }

  /** The take lanes' lanes marked while the draw mode is on, their pointer a crosshair. */
  const markDrawing = () => {
    const on = automation?.drawing() === true;
    for (const lane of root.querySelectorAll<HTMLElement>(
      `${TAKE_ROW} ${LANE}`
    )) {
      lane.toggleAttribute("data-drawing", on);
      lane.style.cursor = on ? "crosshair" : "";
    }
  };

  /** A press on a take lane in the draw mode, until the selection it makes is committed: the lane, and the clip under it. */
  let drawn: { clip?: string; lane: string; source: string } | undefined;
  const pressToComp = (event: PointerEvent) => {
    const target = event.target as Element | null;
    const lane = target?.closest(LANE);
    drawn =
      event.button === 0 &&
      automation?.drawing() &&
      lane?.closest(TAKE_ROW) &&
      !target?.closest(HEADER) &&
      !target?.closest(CLIP_OWN)
        ? {
            clip:
              target
                ?.closest('[data-slot="timeline-clip"]')
                ?.querySelector("[data-clip-content]")
                ?.getAttribute("data-clip-content") ?? undefined,
            lane: lane.getAttribute("data-track") ?? "",
            source: event.pointerType || "mouse",
          }
        : undefined;
  };
  /** The selection the press made, committed: the time it holds on take lanes comped, else the clip pressed. */
  const compDrawn = (change: ModelChange) => {
    if (!drawn || change.type !== "commit") {
      if (change.reason === "cancel") {
        drawn = undefined;
      }
      return;
    }
    const { clip, lane, source } = drawn;
    drawn = undefined;
    const origin = { reason: "draw", source };
    if (selection.get().range) {
      takes.comp(undefined, undefined, undefined, origin);
      return;
    }
    const item = sequence
      .get()
      .find((each) => each.id === clip && each.lane === lane);
    if (item) {
      takes.comp(lane, item.start, item.start + item.length, origin);
    }
  };

  /** The edge of a comp a handle stands for, as it is now, with its track. */
  const edgeOf = (handle: Element) => {
    const track = trackOfTake(takeAt(handle));
    const at = Number(handle.getAttribute("data-at"));
    const edge = track && nearEdge(track, at);
    return track && edge ? { edge, track } : undefined;
  };
  const nearEdge = (track: Track, at: number) =>
    takes.edges(track.id).find((each) => Math.abs(each.at - at) < NEAR);
  /** Moves an edge toward `to`, as far as its takes hold it: where it went. */
  const moveEdge = (
    track: Track,
    edge: CompEdge,
    to: number,
    origin: { reason: string; source: string }
  ) => {
    const goes = Math.min(edge.latest, Math.max(edge.earliest, to));
    if (Math.abs(goes - edge.at) > NEAR) {
      takes.moveEdge(track.id, edge.at, goes, origin);
    }
    return goes;
  };

  /** An edge of a comp dragged: the pieces follow the pointer, on the grid unless Cmd or Ctrl is held, one step of undo. */
  let stopDrag: (() => void) | undefined;
  const dragEdge = (event: PointerEvent) => {
    const handle = (event.target as Element | null)?.closest<HTMLElement>(EDGE);
    const lane = handle?.closest<HTMLElement>(LANE);
    const found = handle && event.button === 0 ? edgeOf(handle) : undefined;
    if (!(found && lane)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    handle?.focus({ preventScroll: true });
    const { track } = found;
    const from = found.edge.at;
    let at = from;
    const unit =
      sequence.length() / Math.max(lane.getBoundingClientRect().width, 1);
    const origin = { reason: "drag", source: event.pointerType || "mouse" };
    sequence.begin(origin);
    stopDrag = bindDrag(root, event, {
      cancelOnEscape: true,
      onEnd: (_, canceled) => {
        stopDrag = undefined;
        if (canceled) {
          sequence.cancel();
        } else {
          sequence.end();
        }
      },
      onMove: ({ event: move }) => {
        const edge = nearEdge(track, at);
        const wanted = from + (move.clientX - event.clientX) * unit;
        const step = place.step();
        if (edge) {
          at = moveEdge(
            track,
            edge,
            step > 0 && !bypassesGrid(move)
              ? snapMove(wanted, from, { offset: 0, step })
              : wanted,
            origin
          );
        }
      },
      threshold: 3,
    });
  };

  /** The arrows on an edge of a comp: a grid step earlier or later, a step of undo each. */
  const edgeKey = (event: KeyboardEvent, handle: Element) => {
    let by: -1 | 1 | undefined;
    if (matchesShortcut(event, edgeShortcuts.later)) {
      by = 1;
    } else if (matchesShortcut(event, edgeShortcuts.earlier)) {
      by = -1;
    }
    const found = by === undefined ? undefined : edgeOf(handle);
    if (!(found && by)) {
      return false;
    }
    moveEdge(
      found.track,
      found.edge,
      gridLineFrom(found.edge.at, by, place.step() || 1),
      { reason: "keyboard", source: "keyboard" }
    );
    // Drawn now, so the next key finds it where it went.
    paint();
    return true;
  };

  /** A take lane's header pressed with a pointer: it selects that lane. */
  const hold = (event: PointerEvent) => {
    const target = event.target as Element | null;
    const lane = takeAt(target);
    const button = target?.closest("button, input");
    if (
      event.button !== 0 ||
      lane === undefined ||
      !target?.closest(HEADER) ||
      (button && !button.matches(TAKE_LABEL))
    ) {
      return;
    }
    const mac = ariaKeyshortcuts("Mod+A").startsWith("Meta");
    if (event.ctrlKey && mac) {
      // A right-click: the menu's.
      return;
    }
    event.preventDefault();
    const origin = { reason: "press", source: event.pointerType || "mouse" };
    if (event.metaKey || event.ctrlKey) {
      selection.toggleTrack(lane, origin);
    } else {
      selection.selectTrack(lane, event.shiftKey, origin);
    }
    labelOf(lane)?.focus({ preventScroll: true });
  };

  const press = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const toggle = target?.closest("[data-take-action]");
    if (toggle?.getAttribute("data-take-action") === "audition") {
      takes.audition(takeAt(toggle), undefined, {
        source: event.detail === 0 ? "keyboard" : "mouse",
      });
      return;
    }
    if (toggle) {
      const track = toggle
        .closest(HEADER)
        ?.parentElement?.querySelector(LANE)
        ?.getAttribute("data-track");
      takes.show(track ?? undefined, undefined, {
        source: event.detail === 0 ? "keyboard" : "mouse",
      });
      return;
    }
    const lane = takeAt(target);
    // From the keyboard, the press on its name selects its lane.
    if (
      lane !== undefined &&
      event.detail === 0 &&
      target?.closest(TAKE_LABEL)
    ) {
      selection.selectTrack(lane, event.shiftKey, {
        reason: "press",
        source: "keyboard",
      });
    }
  };

  const named = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (target?.closest(TAKE_LABEL)) {
      rename(takeAt(target));
    }
  };

  /** The arrows on a take lane's name: to the lane beside, any lane's name, and Left to its track's, the take lanes hidden. */
  const arrowKey = (event: KeyboardEvent, lane: string) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return false;
    }
    const origin = { reason: "keyboard", source: "keyboard" as const };
    if (event.key === "ArrowLeft") {
      const track = trackOfTake(lane)?.id;
      takes.show(track, false, origin);
      keepFocus(track);
      return true;
    }
    const by = ({ ArrowDown: 1, ArrowUp: -1 } as const)[
      event.key as "ArrowDown" | "ArrowUp"
    ];
    if (by === undefined) {
      return false;
    }
    // Through every row's name: an automation lane's too.
    const to = nameBeside(root, event.target as Element, by);
    if (to?.lane !== undefined) {
      selection.selectTrack(to.lane, event.shiftKey, origin);
    }
    to?.name.focus();
    return true;
  };

  /** Alt with plus or minus on a take lane: the take lanes meant a step taller or shorter, one step of undo. */
  const heightKey = (event: KeyboardEvent, target: Element) => {
    const by = heightStepOf(event);
    if (by === 0) {
      return false;
    }
    const origin = { reason: "keyboard", source: "keyboard" as const };
    tracks.begin(origin);
    for (const lane of meant(target)) {
      const height = tracks.laneOf(lane)?.take?.height ?? TRACK_HEIGHT.min;
      takes.resize(lane, height + by * TRACK_HEIGHT.step, origin);
    }
    tracks.end();
    return true;
  };

  /** A key on a take lane's header: its arrows, its height, then its commands. */
  const headerKey = (event: KeyboardEvent, target: Element) => {
    const lane = takeAt(target);
    if (lane === undefined || !target.closest(TAKE_LABEL)) {
      return false;
    }
    if (arrowKey(event, lane) || heightKey(event, target)) {
      return true;
    }
    const command = (
      Object.keys(takeShortcuts) as (keyof typeof takeShortcuts)[]
    ).find((name) => matchesShortcut(event, takeKeys[name]));
    if (command) {
      run(command, meant(target), "keyboard");
    }
    return command !== undefined;
  };

  /** A key over the lanes: on a take lane T auditions it and Alt with plus or minus resizes it, then Enter and Mod with Up and Down, when there is something of a take to put in. */
  const laneKey = (event: KeyboardEvent, target: Element) => {
    const origin = { reason: "keyboard", source: "keyboard" as const };
    const take = takeAt(target);
    if (take !== undefined && matchesShortcut(event, takeKeys.audition)) {
      return takes.audition(take, undefined, origin).ok;
    }
    if (take !== undefined && heightKey(event, target)) {
      return true;
    }
    if (matchesShortcut(event, compKeys.comp)) {
      const done = takes.comp(undefined, undefined, undefined, origin);
      if (done.ok) {
        announce("Copied to the track");
      }
      return done.ok;
    }
    const direction = matchesShortcut(event, compKeys.next)
      ? 1
      : matchesShortcut(event, compKeys.previous) && -1;
    if (!direction) {
      return false;
    }
    const done = takes.swap(direction, origin);
    if (done.ok) {
      announce((done.takes as string[]).join(", "));
    }
    return done.ok;
  };

  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (!target || target.closest(TYPED)) {
      return;
    }
    let taken = false;
    const edge = target.closest(EDGE);
    if (edge) {
      taken = edgeKey(event, edge);
    } else if (target.closest(TAKE_ROW) && target.closest(HEADER)) {
      taken = headerKey(event, target);
    } else if (
      target.closest(LANE) &&
      !target.closest(HEADER) &&
      !target.closest(HANDLES)
    ) {
      taken = laneKey(event, target);
    }
    if (taken) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const open = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const lane = takeAt(target);
    if (
      lane === undefined ||
      !target?.closest(HEADER) ||
      target.closest(TYPED)
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    opened = lane;
    if (!selectedLanes().includes(lane)) {
      selection.selectTrack(lane, false, { reason: "press", source: "mouse" });
    }
    const track = trackOfTake(lane);
    const list = track?.takes ?? [];
    const chosen = meant(labelOf(lane));
    const played = track ? takes.played(track.id) : new Map();
    const off: Partial<Record<Command, boolean>> = {
      down: chosen.includes(list.at(-1)?.id ?? ""),
      removeUnused: list.every(
        (take) => (played.get(take.id)?.length ?? 0) > 0
      ),
      up: chosen.includes(list[0]?.id ?? ""),
    };
    for (const [name, item] of items) {
      Object.assign(item, { disabled: off[name] === true });
    }
    // It says what it would do now.
    const said = items.get("audition")?.querySelector("span");
    if (said) {
      said.textContent =
        track?.audition === lane ? "Stop audition" : "Audition";
    }
    placeOver(root, element);
    openAt(event);
  };

  const unsay = sayKeys(root, {
    ...takeKeys,
    ...compKeys,
    ...HEIGHT_SHORTCUTS,
  });
  root.addEventListener("pointerdown", dragEdge, true);
  root.addEventListener("pointerdown", hold, true);
  root.addEventListener("pointerdown", pressToComp, true);
  root.addEventListener("click", press);
  root.addEventListener("dblclick", named);
  root.addEventListener("keydown", key, true);
  root.addEventListener("contextmenu", open, true);
  mark();
  paint();
  markDrawing();
  const stops = [
    selection.subscribe(mark),
    selection.subscribe(compDrawn),
    automation?.subscribe(markDrawing) ?? (() => undefined),
    sequence.subscribe(() => {
      mark();
      paintSoon();
    }),
    tracks.subscribe(paintSoon),
    watchRows(root, () => {
      marked = undefined;
      mark();
      paint();
      markDrawing();
    }),
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
    unsay();
    cancelAnimationFrame(painting);
    if (stopDrag) {
      stopDrag();
      sequence.end();
    }
    root.removeEventListener("pointerdown", dragEdge, true);
    root.removeEventListener("pointerdown", hold, true);
    root.removeEventListener("pointerdown", pressToComp, true);
    root.removeEventListener("click", press);
    root.removeEventListener("dblclick", named);
    root.removeEventListener("keydown", key, true);
    root.removeEventListener("contextmenu", open, true);
    element.remove();
    for (const each of root.querySelectorAll(`[data-take-played], ${EDGE}`)) {
      each.remove();
    }
  };
}
