import { announce, ariaKeyshortcuts, matchesShortcut } from "@ui-sdk/core";
import {
  LENGTH_PROPERTY,
  OFFSET_PROPERTY,
  UNIT_PROPERTY,
} from "@/components/audio-ui/timeline/core/layout";
import { CLIP_HUES } from "@/models/arrangement/clip-look";
import {
  nameBeside,
  nameField,
  revealTrack,
  sayKeys,
  watchRows,
} from "@/models/arrangement/gestures";
import {
  DELETE_GLYPH,
  DUPLICATE_GLYPH,
  itemOf,
  make,
  pointerMenu,
  separator,
} from "@/models/arrangement/menu-parts";
import type { Automation } from "@/models/automation";
import type { ModelChange, Source } from "@/models/model";
import type { Selection } from "@/models/selection";
import type { Sequence } from "@/models/sequence";
import type { Takes } from "@/models/takes";
import type { Take, Track, Tracks } from "@/models/tracks";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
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
/** What of a clip moves it or has keys of its own: a press there comps nothing, in the draw mode too. */
const CLIP_OWN = `[data-slot="timeline-clip-header"], ${HANDLES}`;

/** Lanes stacked: the button that shows and hides a track's take lanes, and the menus' item. */
export const TAKES_GLYPH = "M4 5h16v5H4zM4 14h16M4 19h16";
const INSERT_TAKE_GLYPH = "M4 6h16M4 12h9M4 18h9M17 13v6M14 16h6";
/** Headphones: a take heard alone. */
export const AUDITION_GLYPH =
  "M4 16v-4a8 8 0 0 1 16 0v4M4 15h3v5H4zM17 15h3v5h-3z";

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
  "before:absolute before:inset-y-0 before:start-0 before:w-1 before:bg-[var(--track-color,transparent)] flex items-center border-foreground/20 ps-8.5 pe-2 select-none";

/** A take lane's name, the button that takes its keys: its focus ring goes around the header. */
export const TAKE_NAME_CLASS =
  "min-w-0 flex-1 cursor-default truncate text-start text-muted-foreground text-xs outline-none after:pointer-events-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset aria-pressed:text-foreground";

/** What a track plays from a take, over the take's clips, in the track's colour. */
const PLAYED_CLASS =
  "pointer-events-none absolute inset-y-0 z-20 border-(--take-color) border-t-2 bg-(--take-color)/30";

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
  glyph: string;
  label: string;
  name: Command;
} | null)[] = [
  {
    glyph: "M12 4v12M7 11l5 5 5-5M5 20h14",
    label: "Copy to track",
    name: "comp",
  },
  { glyph: AUDITION_GLYPH, label: "Audition", name: "audition" },
  null,
  {
    glyph: "M4 20h4L18.5 9.5l-4-4L4 16zM13.5 6.5l4 4",
    label: "Rename",
    name: "rename",
  },
  { glyph: DUPLICATE_GLYPH, label: "Duplicate", name: "duplicate" },
  { glyph: "M12 19V5M6 11l6-6 6 6", label: "Move up", name: "up" },
  { glyph: "M12 5v14M6 13l6 6 6-6", label: "Move down", name: "down" },
  { glyph: DELETE_GLYPH, label: "Delete", name: "remove" },
  null,
  { glyph: INSERT_TAKE_GLYPH, label: "Insert take lane", name: "insert" },
  { glyph: TAKES_GLYPH, label: "Hide take lanes", name: "hide" },
  {
    glyph: DELETE_GLYPH,
    label: "Delete unused take lanes",
    name: "removeUnused",
  },
  { glyph: DELETE_GLYPH, label: "Delete all take lanes", name: "removeAll" },
];

/** The keys an item of the menu says. */
const KEYS: Partial<Record<Command, string>> = {
  ...takeShortcuts,
  comp: compShortcuts.comp,
  hide: "Mod+Alt+U",
  insert: "Shift+Alt+T",
};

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
 * handles keep their own presses. Returns how to stop.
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
  }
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

  /** The bands drawn in a take lane, as many as `count` at least. */
  const bandsIn = (lane: HTMLElement, count: number) => {
    const bands = [...lane.children].filter((each) =>
      each.hasAttribute("data-take-played")
    ) as HTMLElement[];
    while (bands.length < count) {
      const band = make("div", PLAYED_CLASS);
      band.setAttribute("aria-hidden", "true");
      band.setAttribute("data-take-played", "");
      band.style.left = `calc(var(${UNIT_PROPERTY}) * var(${OFFSET_PROPERTY}))`;
      band.style.width = `calc(var(${UNIT_PROPERTY}) * var(${LENGTH_PROPERTY}))`;
      lane.append(band);
      bands.push(band);
    }
    return bands;
  };

  /** Draws what each track plays from its take lanes in them, in its colour. */
  const paint = () => {
    for (const lane of root.querySelectorAll<HTMLElement>(
      `${TAKE_ROW} ${LANE}`
    )) {
      const owned = tracks.laneOf(lane.getAttribute("data-track") ?? "");
      const stretches =
        owned?.take === undefined
          ? []
          : (takes.played(owned.track.id).get(owned.take.id) ?? []);
      const color = owned?.track.color;
      for (const [index, band] of bandsIn(lane, stretches.length).entries()) {
        const stretch = stretches[index];
        if (stretch) {
          band.style.setProperty(OFFSET_PROPERTY, String(stretch[0]));
          band.style.setProperty(
            LENGTH_PROPERTY,
            String(stretch[1] - stretch[0])
          );
          band.style.setProperty(
            "--take-color",
            color ? CLIP_HUES[color] : "var(--primary)"
          );
        } else {
          band.remove();
        }
      }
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
    name.after(host);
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
  const items = new Map<Command, HTMLElement>();
  for (const each of ITEMS) {
    if (!each) {
      content.append(separator());
      continue;
    }
    const item = itemOf(each, KEYS[each.name] ?? "", `take-${each.name}`, () =>
      later(() => run(each.name, meant(labelOf(opened)), "mouse"))
    );
    items.set(each.name, item);
    content.append(item);
  }
  document.body.append(element);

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

  /** A key on a take lane's header: its arrows, then its commands. */
  const headerKey = (event: KeyboardEvent, target: Element) => {
    const lane = takeAt(target);
    if (lane === undefined || !target.closest(TAKE_LABEL)) {
      return false;
    }
    if (arrowKey(event, lane)) {
      return true;
    }
    const command = (
      Object.keys(takeShortcuts) as (keyof typeof takeShortcuts)[]
    ).find((name) => matchesShortcut(event, takeShortcuts[name]));
    if (command) {
      run(command, meant(target), "keyboard");
    }
    return command !== undefined;
  };

  /** A key over the lanes: T on a take lane auditions it, Enter and Mod with Up and Down, when there is something of a take to put in. */
  const laneKey = (event: KeyboardEvent, target: Element) => {
    const origin = { reason: "keyboard", source: "keyboard" as const };
    const take = takeAt(target);
    if (take !== undefined && matchesShortcut(event, takeShortcuts.audition)) {
      return takes.audition(take, undefined, origin).ok;
    }
    if (matchesShortcut(event, compShortcuts.comp)) {
      const done = takes.comp(undefined, undefined, undefined, origin);
      if (done.ok) {
        announce("Copied to the track");
      }
      return done.ok;
    }
    const direction = matchesShortcut(event, compShortcuts.next)
      ? 1
      : matchesShortcut(event, compShortcuts.previous) && -1;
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
    if (target.closest(TAKE_ROW) && target.closest(HEADER)) {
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
    openAt(event);
  };

  sayKeys(root, { ...takeShortcuts, ...compShortcuts });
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
    cancelAnimationFrame(painting);
    root.removeEventListener("pointerdown", hold, true);
    root.removeEventListener("pointerdown", pressToComp, true);
    root.removeEventListener("click", press);
    root.removeEventListener("dblclick", named);
    root.removeEventListener("keydown", key, true);
    root.removeEventListener("contextmenu", open, true);
    element.remove();
    for (const band of root.querySelectorAll("[data-take-played]")) {
      band.remove();
    }
  };
}
