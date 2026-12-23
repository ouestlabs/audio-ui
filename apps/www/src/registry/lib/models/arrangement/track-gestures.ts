import type { Glyph } from "@audio-ui/icons";
import {
  addAudioTrack,
  addAutomation,
  addLane,
  addMidiTrack,
  arm,
  arrowDown,
  arrowUp,
  automation as automationGlyph,
  chevronRight,
  duplicate,
  fit,
  group,
  mute,
  pencil,
  plus,
  send,
  sequencer,
  solo,
  takes as takesGlyph,
  tracks as tracksGlyph,
  trash,
} from "@audio-ui/icons/glyphs";
import {
  announce,
  ariaKeyshortcuts,
  isRTL,
  matchesShortcut,
  reorderMessage,
} from "@ui-sdk/core";
import type { Automation } from "../automation";
import type { Source } from "../model";
import type { Selection } from "../selection";
import type { ClipColor, OwnColor, Sequence } from "../sequence";
import type { Takes } from "../takes";
import { TRACK_HEIGHT, type Track, type Tracks } from "../tracks";
import { movedByStep, withTheirs } from "../tracks/groups";
import { type KeysFor, sayKeys } from "../transport/keys";
import { showsAutomation } from "./automation-lane";
import { hueOf } from "./clip-look";
import {
  HEIGHT_SHORTCUTS,
  heightStepOf,
  nameBeside,
  nameField,
  revealTrack,
  watchRows,
} from "./gestures";
import {
  colorChoice,
  fillOnReach,
  glyphOf,
  itemOf,
  make,
  POPUP_CLASS,
  placeOver,
  pointerMenu,
  separator,
} from "./menu-parts";
import { bindTrackOrder } from "./track-order";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const LANE = "[data-track]";
const HEADER = '[data-slot="timeline-track-header"]';
const TRACK = "[data-track-name]";
const ACTION = "[data-track-action]";
/** A track's name in its header: the button that takes its keys. */
const LABEL = "[data-track-label]";
/** A take lane's row or an automation lane's, and the buttons that show a track's: their own (`bindTakes`, `bindAutomation`). */
const TAKE_ROW = "[data-take-of], [data-automation-of]";
const TAKES = `${TAKE_ROW}, [data-take-action], [data-automation-action]`;

/** What a header's buttons and keys do to the tracks. */
type Command =
  | "add"
  | "addAutomation"
  | "addMidi"
  | "addReturn"
  | "addSequencer"
  | "arm"
  | "automation"
  | "down"
  | "duplicate"
  | "fit"
  | "fold"
  | "group"
  | "insertTake"
  | "mute"
  | "remove"
  | "rename"
  | "solo"
  | "takes"
  | "ungroup"
  | "unfoldAll"
  | "up";

/** The keys of the tracks, over a header; the lanes answer the ones of `OVER_LANES`, for the tracks selected. */
export const trackShortcuts: Record<
  Exclude<
    Command,
    "add" | "addAutomation" | "addMidi" | "addReturn" | "addSequencer"
  >,
  string
> = {
  arm: "C",
  automation: "A",
  down: "Mod+ArrowDown",
  duplicate: "Mod+D",
  fit: "H",
  fold: "U",
  group: "Mod+G",
  insertTake: "Shift+Alt+T",
  mute: "0",
  remove: "Delete Backspace",
  rename: "F2",
  solo: "S",
  takes: "Mod+Alt+U",
  ungroup: "Mod+Shift+G",
  unfoldAll: "Alt+U",
  up: "Mod+ArrowUp",
};
/** The track keys the lanes take too: the others there are the clips'. */
const OVER_LANES: readonly Command[] = [
  "arm",
  "automation",
  "fit",
  "fold",
  "group",
  "insertTake",
  "solo",
  "takes",
  "ungroup",
  "unfoldAll",
];

/** The commands whose track takes the keys once done: the one made, or let out of its group. */
const MAKES: readonly Command[] = [
  "add",
  "addMidi",
  "addReturn",
  "addSequencer",
  "duplicate",
  "group",
  "ungroup",
];

/** The header's switches: each a button with `data-track-action`, pressed with its flag. */
export type TrackSwitch = "arm" | "fold" | "mute" | "solo";

/**
 * The switches of a track's header after its name, the same in every view.
 * Mute and solo by their letter, a tint each once pressed, read at a glance
 * across the tracks: a theme sets `--mute` and `--solo`; without them, an amber
 * and a blue. Arm by its ring, in the recording colour once armed.
 */
export const headerSwitches = (track: Track) =>
  [
    {
      action: "mute",
      label: `Mute ${track.name}`,
      pressed: track.muted === true,
      text: "M",
      tone: "data-pressed:border-[color-mix(in_oklab,var(--mute,oklch(0.8_0.16_75))_55%,transparent)] data-pressed:bg-[color-mix(in_oklab,var(--mute,oklch(0.8_0.16_75))_22%,transparent)]",
    },
    {
      action: "solo",
      label: `Solo ${track.name}`,
      pressed: track.soloed === true,
      text: "S",
      tone: "data-pressed:border-[color-mix(in_oklab,var(--solo,oklch(0.6_0.19_255))_55%,transparent)] data-pressed:bg-[color-mix(in_oklab,var(--solo,oklch(0.6_0.19_255))_22%,transparent)]",
    },
    // A return or a group records nothing: it has no arm.
    ...(track.kind === "return" || track.kind === "group"
      ? []
      : [
          {
            action: "arm",
            glyph: arm,
            label: `Arm ${track.name}`,
            pressed: track.armed === true,
            tone: "[--icon-record:currentColor] data-pressed:text-destructive",
          } as const,
        ]),
  ] as const;

export const FOLD_CLASS =
  "[&[aria-expanded=true]_svg]:rotate-90 rtl:[&[aria-expanded=false]_svg]:-scale-x-100";

/** How tall a track's row is, in px: folded, its header's row and its clips' title bars; else as it was set, or its share of the room with `undefined`. */
export const rowHeight = (track: Pick<Track, "folded" | "height">) =>
  track.folded ? 28 : track.height;

/**
 * A track's row, the same in every view. One with a height keeps it; the
 * others share the room there is, and never go under `TRACK_HEIGHT.min`. One
 * that is not heard (`data-silent`) has its clips dim, one dragged to another
 * place (`data-moving`) is dim itself. A folded one (`data-folded`) has its
 * clips as their title bars alone, the whole height, its switches smaller and
 * as far from its edges as from each other, on the same centres as an open
 * track's, and in a narrow arrangement its fold and its name alone: every
 * other button of its header would wrap under them, out of its row.
 */
export const rowClass = (track: Pick<Track, "folded" | "height">) =>
  `${rowHeight(track) === undefined ? "min-h-12 grow basis-16" : "shrink-0"} relative min-w-full w-max border-foreground/20 border-b transition-opacity duration-150 motion-reduce:transition-none data-moving:opacity-30 data-silent:[&_[data-slot=timeline-clip]]:opacity-40 data-folded:[&_[data-slot=timeline-clip-header]]:h-full data-folded:[&_[data-slot=timeline-clip-header]]:border-b-0 data-folded:[&_[data-slot^=timeline-clip-fade]]:hidden data-folded:[&_[data-track-action][aria-pressed]]:mx-0.5 data-folded:[&_[data-track-action][aria-pressed]]:size-5 data-folded:[&_[data-track-action][aria-pressed]]:min-w-5 data-folded:[&_[data-track-action][aria-pressed]]:rounded-md data-folded:[&_[data-track-action][aria-pressed]]:text-xs data-folded:[&_[data-track-action][aria-pressed]_svg]:size-3.5 @max-2xl:data-folded:[&_[data-slot=timeline-track-header]>:not([data-track-action=fold],[data-track-label])]:hidden`;

/**
 * The row under the last track (`data-under-tracks`), the same in every view:
 * the headers' column and a lane go on down to the time through the height the
 * tracks leave. Hidden while a track takes that height (`grow`). With a clip
 * held over it (`data-drop`), it has the height of the track the drop makes.
 */
export const UNDER_TRACKS_CLASS =
  "flex w-max min-w-full shrink-0 grow [.grow~&]:hidden data-drop:flex! data-drop:min-h-12 data-drop:basis-[calc(var(--drop-rows,1)*4rem)]";

/**
 * A track's header, the same in every view: the bar of its colour at its
 * start, then its row of buttons, under its name in a narrow arrangement.
 */
export const TRACK_HEADER_CLASS =
  "before:absolute before:inset-y-0 before:start-0 before:w-1 before:bg-[var(--track-color,transparent)] flex flex-wrap content-center items-center gap-x-1 border-foreground/20 ps-[calc(0.375rem+var(--track-depth,0)*0.75rem)] pe-2 select-none data-drag-preview:shadow-lg data-drag-preview:ring-1 data-drag-preview:ring-foreground/10";

/** The name in a header, the button that takes the track's keys: its focus ring goes around the header. */
export const TRACK_NAME_CLASS =
  "min-w-0 flex-1 cursor-default truncate text-start font-medium text-sm outline-none after:pointer-events-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset @max-2xl:basis-[calc(100%-2rem)]";

/** The groups deep a header is drawn at most: past it, a name would have no room. */
const DEEPEST = 4;

/** How a track's header shows its colour, what `TRACK_HEADER_CLASS` draws its bar in, and how many groups it is in, how far in it starts. */
export const trackLook = (
  track: Pick<Track, "color">,
  depth = 0
): Record<string, string> => ({
  ...(track.color ? { "--track-color": hueOf(track.color) } : {}),
  ...(depth > 0 ? { "--track-depth": String(Math.min(depth, DEEPEST)) } : {}),
});

/** The colour a clip wears: its own, else its track's. */
export const clipColorOn = (
  clip: { color?: ClipColor | OwnColor },
  track: Pick<Track, "color">
): ClipColor | OwnColor | undefined => clip.color ?? track.color;

const INSERT_AUDIO = {
  glyph: addAudioTrack,
  label: "Insert audio track",
  name: "add",
} as const;
const INSERT_MIDI = {
  glyph: addMidiTrack,
  label: "Insert MIDI track",
  name: "addMidi",
} as const;
const INSERT_SEQUENCER = {
  glyph: sequencer,
  label: "Insert sequencer track",
  name: "addSequencer",
} as const;
const INSERT_RETURN = {
  glyph: send,
  label: "Insert return track",
  name: "addReturn",
} as const;
/** What the kind of a track to add is named by: the command that adds it. */
const ADDS = {
  add: "audio",
  addMidi: "midi",
  addReturn: "return",
  addSequencer: "sequencer",
} as const;
type Add = keyof typeof ADDS;

const KIND_LABELS = {
  audio: "Audio track",
  group: "Group",
  main: "Main track",
  midi: "MIDI track",
  return: "Return track",
  sequencer: "Sequencer track",
} as const;

/** What a track's name says it is to a screen reader: an audio or a MIDI track, a group, a return. */
export const trackKindLabel = (track: Pick<Track, "kind">) =>
  KIND_LABELS[track.kind ?? "audio"];
const FIT = {
  glyph: fit,
  label: "Fit all tracks",
  name: "fit",
} as const;
const ITEMS: readonly ({
  glyph: Glyph;
  label: string;
  name: Command;
} | null)[] = [
  {
    glyph: pencil,
    label: "Rename",
    name: "rename",
  },
  null,
  { glyph: chevronRight, label: "Fold", name: "fold" },
  FIT,
  {
    glyph: mute,
    label: "Mute",
    name: "mute",
  },
  {
    glyph: solo,
    label: "Solo",
    name: "solo",
  },
  { glyph: arm, label: "Arm", name: "arm" },
  null,
  { glyph: takesGlyph, label: "Show take lanes", name: "takes" },
  {
    glyph: addLane,
    label: "Insert take lane",
    name: "insertTake",
  },
  { glyph: automationGlyph, label: "Show automation", name: "automation" },
  {
    glyph: addAutomation,
    label: "Add automation lane",
    name: "addAutomation",
  },
  null,
  { glyph: arrowUp, label: "Move up", name: "up" },
  { glyph: arrowDown, label: "Move down", name: "down" },
  { glyph: group, label: "Group", name: "group" },
  { glyph: tracksGlyph, label: "Ungroup", name: "ungroup" },
  null,
  INSERT_AUDIO,
  INSERT_MIDI,
  INSERT_SEQUENCER,
  INSERT_RETURN,
  { glyph: duplicate, label: "Duplicate", name: "duplicate" },
  { glyph: trash, label: "Delete", name: "remove" },
];

/** The tracks' menu: it opens on a right-click on a header, or its menu key, over the tracks selected. */
function trackMenu(
  run: (command: Command) => void,
  color: (wanted: string) => void,
  closed: () => void,
  shortcuts: KeysFor<typeof trackShortcuts>
) {
  const { content, element, openAt } = pointerMenu("Track", closed);
  const items = new Map<Command, HTMLElement>();
  for (const each of ITEMS) {
    if (!each) {
      content.appendChild(separator());
      continue;
    }
    const keys =
      (shortcuts as Partial<Record<Command, string>>)[each.name] ?? "";
    const item = itemOf(each, keys, `track-${each.name}`, () => run(each.name));
    items.set(each.name, item);
    content.appendChild(item);
  }
  const colors = colorChoice(element, color);
  items.get("rename")?.insertAdjacentElement("afterend", colors.item);
  /** An item's label, as what it would do now. */
  const say = (name: Command, label: string) => {
    const span = items.get(name)?.querySelector("span");
    if (span) {
      span.textContent = label;
    }
  };
  return {
    element,
    picker: colors.element,
    open: (
      event: MouseEvent,
      now: {
        color: string | null;
        every: (flag: "armed" | "folded" | "muted" | "soloed") => boolean;
        /** Whether the tracks can go up, down, in a group or out of theirs, and be deleted (the first goes no higher, and one track stays), have take lanes to show, or take them or automation at all. */
        off: Record<
          | "addAutomation"
          | "arm"
          | "automation"
          | "down"
          | "group"
          | "insertTake"
          | "remove"
          | "takes"
          | "ungroup"
          | "up",
          boolean
        >;
        /** Whether their take lanes are all shown. */
        shown: boolean;
        /** Whether their automation lanes are all shown. */
        showsAutomation: boolean;
      }
    ) => {
      say("fold", now.every("folded") ? "Unfold" : "Fold");
      say("mute", now.every("muted") ? "Unmute" : "Mute");
      say("solo", now.every("soloed") ? "Unsolo" : "Solo");
      say("arm", now.every("armed") ? "Disarm" : "Arm");
      say("takes", now.shown ? "Hide take lanes" : "Show take lanes");
      say(
        "automation",
        now.showsAutomation ? "Hide automation" : "Show automation"
      );
      for (const name of [
        "addAutomation",
        "arm",
        "automation",
        "down",
        "group",
        "insertTake",
        "remove",
        "takes",
        "ungroup",
        "up",
      ] as const) {
        Object.assign(items.get(name) as HTMLElement, {
          disabled: now.off[name],
        });
      }
      colors.prepare(event, now.color);
      openAt(event);
    },
  };
}

/**
 * What is done to the tracks of an arrangement, whatever draws it. A button in
 * the element of `root` with `data-add-track`, the corner under the headers
 * beside the scrollbar, over the time's row too, opens a menu that puts an
 * audio or a MIDI track at the end. A press on a header selects its track, Shift every track to it and Cmd or Ctrl that one
 * too, and gives its name the keys; dragged, it takes the tracks selected to
 * another place (`bindTrackOrder`), a group with its tracks. The buttons of each header
 * (`data-track-action`: fold, mute, solo, arm), the keys of its name
 * (`trackShortcuts`), a double-click on the name or F2 to name it in place, and
 * a menu a right-click on the header opens, which inserts an audio or a MIDI
 * track after; under the last one, the menu puts one at the end. They go to the tracks selected when the header's is one
 * of them, else to its own; solo and arm with Cmd or Ctrl keep the others, a
 * fold with Alt folds every track. Up and Down go from name to name, Shift
 * extending, and with Cmd or Ctrl move the tracks; Left folds and Right
 * unfolds. Alt with plus and minus makes the tracks taller and shorter, and H
 * fits every one in the height there is, then gives their heights back. Cmd or
 * Ctrl with G puts the tracks in a group, with Shift out of it. The
 * headers of the tracks selected wear `data-selected`, and their names are
 * pressed. `shortcuts.tracks` gives the commands other keys. Returns how to
 * stop.
 */
export function bindTracks(
  root: HTMLElement,
  models: {
    selection: Selection;
    sequence: Sequence;
    /** The take lanes, which the keys and the menu show, hide and insert. */
    takes?: Takes;
    /** The automation lanes, which the keys and the menu show, hide and add. */
    automation?: Automation;
    tracks: Tracks;
  },
  {
    tracks: shortcuts = trackShortcuts,
  }: {
    tracks?: KeysFor<typeof trackShortcuts>;
  } = {}
) {
  const { automation, selection, sequence, takes, tracks } = models;

  /** The track a target is in, its own row's: a take lane's row is the take lanes', an automation lane's the automation's. */
  const trackAt = (target: Element | null) => {
    const row = target?.closest(TRACK);
    return row && !row.matches(TAKE_ROW)
      ? (row.getAttribute("data-track-name") ?? undefined)
      : undefined;
  };
  /** The tracks meant: the selected ones when the header's is one of them, else its own. */
  const meant = (target: Element | null): string[] => {
    // A take lane's header, or an automation lane's, means its track.
    const row = target?.closest(TAKE_ROW);
    const own =
      trackAt(target) ??
      row?.getAttribute("data-take-of") ??
      row?.getAttribute("data-automation-of") ??
      undefined;
    const chosen = tracks.selected();
    if (own === undefined || chosen.includes(own)) {
      return [...chosen];
    }
    return [own];
  };
  /** A lane's name in its header, a track's or a take lane's: what takes its keys. */
  const nameOn = (id: string | undefined) =>
    id === undefined
      ? null
      : (root
          .querySelector(`${LANE}[data-track="${CSS.escape(id)}"]`)
          ?.parentElement?.querySelector<HTMLElement>(
            "[data-track-label], [data-take-label]"
          ) ?? null);
  /** The keys stay where they are, or go to a track's name when its header is gone or `move` says so, else to the insert marker. */
  const keepFocus = (id?: string, move = false) =>
    requestAnimationFrame(() => {
      if (!move && root.contains(document.activeElement)) {
        return;
      }
      const name = nameOn(id);
      (
        name ?? root.querySelector<HTMLElement>('[aria-label="Insert marker"]')
      )?.focus({ preventScroll: true });
      const row = name?.closest(TRACK);
      if (row) {
        revealTrack(row);
      }
    });

  /** The tracks selected when last drawn. */
  let marked: string | undefined;
  const mark = () => {
    const chosen = tracks.selected();
    if (chosen.join("|") === marked) {
      return;
    }
    marked = chosen.join("|");
    // By what the views write themselves: on the web, a part names itself only once it is drawn.
    for (const lane of root.querySelectorAll(LANE)) {
      const on = chosen.includes(lane.getAttribute("data-track") ?? "");
      const name = lane.parentElement?.querySelector(LABEL);
      name?.setAttribute("aria-pressed", String(on));
      name?.parentElement?.toggleAttribute("data-selected", on);
    }
  };

  const rename = (id: string | undefined) => {
    const name = nameOn(id);
    const track = tracks.trackOf(id);
    if (!(name && track)) {
      return;
    }
    // The field stands where the name was, as large.
    const host = make("span", "contents");
    name.insertAdjacentElement("afterend", host);
    name.hidden = true;
    nameField(
      host,
      track.name,
      (wanted) => {
        host.remove();
        name.hidden = false;
        if (wanted?.trim() && wanted.trim() !== track.name) {
          tracks.rename(track.id, wanted, { source: "keyboard" });
        }
        keepFocus(track.id);
      },
      "Track name",
      "min-w-0 flex-1 border-0 bg-transparent p-0 font-medium text-sm outline-none @max-2xl:basis-[calc(100%-2rem)]"
    );
  };

  /** Moves the tracks by one, and says where they are: the order is read nowhere else. */
  const shift = (
    to: "down" | "up",
    asked: string[],
    origin: { source: Source }
  ) => {
    tracks.move(asked, to, origin);
    const [first = ""] = asked;
    const all = tracks.get();
    announce(
      reorderMessage({
        count: asked.length,
        key: first,
        label: tracks.trackOf(first)?.name ?? "",
        position: all.findIndex((track) => track.id === first) + 1,
        total: all.length,
        type: "move",
      })
    );
  };

  const run = (
    command: Command,
    ids: readonly string[] | undefined,
    source: Source,
    also = false
  ) => {
    const origin = { source };
    const asked = ids ? [...ids] : undefined;
    /** The track that has the keys: they stay on it, wherever it goes. */
    const own = trackAt(document.activeElement) ?? tracks.selected()[0];
    switch (command) {
      case "rename":
        rename(asked?.[0] ?? tracks.selected()[0]);
        return;
      case "add":
      case "addMidi":
      case "addReturn":
      case "addSequencer":
        tracks.add(undefined, asked?.at(-1), origin, ADDS[command]);
        break;
      case "duplicate":
        tracks.duplicate(asked, origin);
        break;
      case "group":
        tracks.group(asked, undefined, origin);
        break;
      case "ungroup":
        tracks.ungroup(asked, origin);
        break;
      case "remove":
        tracks.remove(asked, origin);
        break;
      case "fold":
        tracks.fold(asked, undefined, origin);
        break;
      case "down":
      case "up":
        shift(command, asked ?? [...tracks.selected()], origin);
        keepFocus(own, true);
        return;
      case "fit":
        tracks.fit(source === "keyboard" ? undefined : true, origin);
        break;
      case "takes":
        takes?.show(asked, undefined, origin);
        break;
      case "automation":
        automation?.show(asked, undefined, origin);
        break;
      case "addAutomation":
        automation?.add(undefined, asked, origin);
        break;
      case "insertTake":
        takes?.insert(asked, origin);
        // The take lane made takes the keys, as a track made does.
        keepFocus(selection.get().head.track, true);
        return;
      case "unfoldAll":
        tracks.fold(
          tracks.get().map((track) => track.id),
          false,
          origin
        );
        break;
      case "mute":
        tracks.mute(asked, undefined, origin);
        break;
      case "solo":
        tracks.solo(asked, undefined, also, origin);
        break;
      default:
        tracks.arm(asked, undefined, also, origin);
    }
    // A track deleted gives the keys to the one in its place, a track added or copied takes them.
    keepFocus(tracks.selected()[0], MAKES.includes(command));
  };

  /** Once the menu has closed and given the focus back, so a name's field keeps it. */
  const later = (then: () => void) =>
    requestAnimationFrame(() => requestAnimationFrame(then));
  /** The track its menu was opened on last, which has the keys once the menu has closed. */
  let opened: string | undefined;
  const menu = trackMenu(
    (command) => later(() => run(command, tracks.selected(), "mouse")),
    (wanted) => tracks.color(wanted, undefined, { source: "mouse" }),
    () => keepFocus(tracks.trackOf(opened)?.id ?? tracks.selected()[0]),
    shortcuts
  );
  /** The one of the column under the last track. */
  const under = pointerMenu("Tracks", () => keepFocus(tracks.selected()[0]));
  /** A track of the kind `command` says, at the end. */
  const atEnd = (command: Add, source: Source) =>
    run(
      command,
      tracks.get().map((track) => track.id),
      source
    );
  under.content.appendChild(
    itemOf(INSERT_AUDIO, "", "under-add", () =>
      later(() => atEnd("add", "mouse"))
    )
  );
  under.content.appendChild(
    itemOf(INSERT_MIDI, "", "under-add-midi", () =>
      later(() => atEnd("addMidi", "mouse"))
    )
  );
  under.content.appendChild(
    itemOf(INSERT_SEQUENCER, "", "under-add-sequencer", () =>
      later(() => atEnd("addSequencer", "mouse"))
    )
  );
  under.content.appendChild(
    itemOf(INSERT_RETURN, "", "under-add-return", () =>
      later(() => atEnd("addReturn", "mouse"))
    )
  );
  under.content.appendChild(
    itemOf(FIT, shortcuts.fit, "under-fit", () =>
      run("fit", undefined, "mouse")
    )
  );
  // The whole corner under the headers, the scrollbar's row and the time's over it (a lane and its top edge): a menu of the tracks to put at the end.
  const adding = make(
    "button",
    "flex grow items-center gap-1.5 ps-4.5 pe-3 text-muted-foreground text-xs outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-expanded:bg-muted aria-expanded:text-foreground",
    [glyphOf(plus), "Add track"]
  );
  adding.setAttribute("type", "button");
  /** Whether the menu was opened from the keys: the track made takes them. */
  let keyed = false;
  adding.addEventListener("click", (event) => {
    keyed = event.detail === 0;
  });
  const kinds = make("ui-menu-content", POPUP_CLASS);
  kinds.setAttribute("aria-label", "Add track");
  const adder = make(
    "ui-menu",
    "absolute inset-x-0 bottom-0 z-50 flex h-[calc(100%+1.25rem+1px)] border-foreground/20 border-e border-t bg-background",
    [make("ui-menu-trigger", "flex grow", [adding]), kinds]
  );
  adder.setAttribute("data-agent-hidden", "");
  fillOnReach(adder, kinds, [
    itemOf({ glyph: addAudioTrack, label: "Audio track" }, "", "add", () =>
      later(() => atEnd("add", keyed ? "keyboard" : "mouse"))
    ),
    itemOf({ glyph: addMidiTrack, label: "MIDI track" }, "", "add-midi", () =>
      later(() => atEnd("addMidi", keyed ? "keyboard" : "mouse"))
    ),
    itemOf(
      { glyph: sequencer, label: "Sequencer track" },
      "",
      "add-sequencer",
      () => later(() => atEnd("addSequencer", keyed ? "keyboard" : "mouse"))
    ),
    itemOf({ glyph: send, label: "Return track" }, "", "add-return", () =>
      later(() => atEnd("addReturn", keyed ? "keyboard" : "mouse"))
    ),
  ]);
  root.querySelector("[data-add-track]")?.appendChild(adder);

  const order = bindTrackOrder(root, tracks, (id) => keepFocus(id));

  /** A header pressed with a pointer, off its buttons: it can be dragged from there. */
  const hold = (event: PointerEvent) => {
    const target = event.target as Element | null;
    if (target?.closest(TAKES)) {
      return;
    }
    const id = trackAt(target);
    const button = target?.closest("button, input, a");
    if (
      event.button !== 0 ||
      id === undefined ||
      !target?.closest(HEADER) ||
      (button && !button.matches(LABEL))
    ) {
      return;
    }
    const mac = ariaKeyshortcuts("Mod+A").startsWith("Meta");
    if (event.ctrlKey && mac) {
      // A right-click: the menu's.
      event.preventDefault();
      return;
    }
    // Before the press is taken: one that is does not begin a drag.
    order.press(event, id);
    event.preventDefault();
    const origin = { reason: "press", source: event.pointerType || "mouse" };
    const chosen = tracks.selected();
    if (event.metaKey || event.ctrlKey) {
      selection.toggleTrack(id, origin);
    } else if (event.shiftKey || !(chosen.length > 1 && chosen.includes(id))) {
      // One of several keeps them all, for a drag: let go where it was, it is selected alone.
      selection.selectTrack(id, event.shiftKey, origin);
    }
    nameOn(id)?.focus({ preventScroll: true });
  };

  const press = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const id = trackAt(target);
    if (
      !target ||
      id === undefined ||
      target.closest(TYPED) ||
      target.closest(TAKES)
    ) {
      return;
    }
    const source = event.detail === 0 ? "keyboard" : "mouse";
    const action = target.closest(ACTION)?.getAttribute("data-track-action") as
      | TrackSwitch
      | undefined;
    if (!action && target.closest(HEADER)) {
      // With a pointer, the press has selected its track already, unless it was one of several.
      const { ctrlKey, metaKey, shiftKey } = event;
      const several =
        tracks.selected().length > 1 && !(ctrlKey || metaKey || shiftKey);
      if (source === "keyboard" || several) {
        selection.selectTrack(id, shiftKey, { reason: "press", source });
      }
    } else if (action === "fold" && event.altKey) {
      // Alt folds every track, or unfolds them when this one is folded.
      tracks.fold(
        tracks.get().map((track) => track.id),
        !tracks.trackOf(id)?.folded,
        { source }
      );
    } else if (action) {
      run(action, meant(target), source, event.metaKey || event.ctrlKey);
    }
  };

  const named = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (target?.closest(LABEL)) {
      rename(trackAt(target));
    }
  };

  /** The arrows on a track's name: to the name beside, selecting its track, and its fold. */
  const arrowKey = (event: KeyboardEvent, target: Element) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !target.closest(LABEL)
    ) {
      return false;
    }
    const origin = { reason: "keyboard", source: "keyboard" as const };
    // Through every row's name: a track's take lanes and automation lanes are under it.
    const beside = (by: -1 | 1) => {
      const to = nameBeside(root, target, by);
      if (to?.lane !== undefined) {
        selection.selectTrack(to.lane, event.shiftKey, origin);
      }
      to?.name.focus();
    };
    // Left folds and Right unfolds, whatever they were; right to left, Right folds.
    const rtl = isRTL(target);
    const keys: Record<string, () => void> = {
      ArrowDown: () => beside(1),
      ArrowLeft: () => tracks.fold(meant(target), !rtl, origin),
      ArrowRight: () => tracks.fold(meant(target), rtl, origin),
      ArrowUp: () => beside(-1),
    };
    const move = keys[event.key];
    move?.();
    return move !== undefined;
  };

  /** Alt with plus or minus: the tracks a step taller or shorter, each from the height it is drawn at. */
  const heightKey = (event: KeyboardEvent, ids: readonly string[]) => {
    const by = heightStepOf(event);
    // A take lane's height is its own.
    if (by === 0 || (event.target as Element).closest(TAKE_ROW)) {
      return false;
    }
    const taller = by > 0;
    const origin = { reason: "keyboard", source: "keyboard" as const };
    // Each measured first: the ones that share the room move as one is given a height.
    const drawn = ids.map((id) => ({
      height:
        tracks.trackOf(id)?.height ??
        root.querySelector<HTMLElement>(
          `${TRACK}[data-track-name="${CSS.escape(id)}"]`
        )?.offsetHeight ??
        0,
      id,
    }));
    tracks.begin(origin);
    for (const { height, id } of drawn) {
      if (!tracks.trackOf(id)?.folded) {
        tracks.resize(
          id,
          height + (taller ? TRACK_HEIGHT.step : -TRACK_HEIGHT.step),
          origin
        );
      } else if (taller) {
        tracks.fold(id, false, origin);
      }
    }
    tracks.end();
    return true;
  };

  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (!target || target.closest(TYPED)) {
      return;
    }
    // A take lane's header is as a lane here: its own keys are the take lanes'.
    const take = target.closest(TAKE_ROW);
    const header = take ? null : target.closest(HEADER);
    if (!(header || take || target.closest(LANE))) {
      return;
    }
    const ids = header || take ? meant(target) : undefined;
    let taken =
      arrowKey(event, target) || heightKey(event, ids ?? tracks.selected());
    if (!taken) {
      const command = (
        Object.keys(trackShortcuts) as (keyof typeof trackShortcuts)[]
      )
        .filter((name) => header || OVER_LANES.includes(name))
        .find((name) => matchesShortcut(event, shortcuts[name]));
      if (command) {
        run(command, ids, "keyboard");
        taken = true;
      }
    }
    if (taken) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const open = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (target?.closest("[data-under-tracks]")) {
      event.preventDefault();
      placeOver(root, under.element);
      under.openAt(event);
      return;
    }
    if (
      !target?.closest(HEADER) ||
      target.closest(TYPED) ||
      target.closest(TAKE_ROW)
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const id = trackAt(target);
    opened = id;
    if (id !== undefined && !tracks.selected().includes(id)) {
      selection.selectTrack(id, false, { reason: "press", source: "mouse" });
    }
    const chosen = tracks
      .get()
      .filter((track) => tracks.selected().includes(track.id));
    const all = tracks.get();
    const [first] = chosen;
    const same = chosen.every((track) => track.color === first?.color);
    const withTakes = chosen.filter((track) => (track.takes?.length ?? 0) > 0);
    placeOver(root, menu.element, menu.picker);
    menu.open(event, {
      color: same && first ? (first.color ?? "none") : null,
      every: (flag) =>
        chosen.length > 0 && chosen.every((track) => track[flag]),
      off: {
        // A return or a group records nothing.
        arm: chosen.every(
          (track) => track.kind === "return" || track.kind === "group"
        ),
        down: movedByStep(all, tracks.selected(), 1) === all,
        group: chosen.some((track) => track.kind === "return"),
        ungroup: !chosen.some(
          (track) => track.kind === "group" || track.group !== undefined
        ),
        addAutomation: !automation,
        automation: !automation,
        insertTake:
          !takes ||
          chosen.some(
            (track) => track.kind === "return" || track.kind === "group"
          ),
        remove: withTheirs(all, tracks.selected()).length >= all.length,
        takes: !takes || withTakes.length === 0,
        up: movedByStep(all, tracks.selected(), -1) === all,
      },
      shown:
        withTakes.length > 0 &&
        withTakes.every((track) => track.takesShown && !track.folded),
      showsAutomation:
        chosen.length > 0 && chosen.every((track) => showsAutomation(track)),
    });
  };

  const unsay = sayKeys(root, { ...shortcuts, ...HEIGHT_SHORTCUTS });
  root.addEventListener("pointerdown", hold, true);
  root.addEventListener("click", press);
  root.addEventListener("dblclick", named);
  root.addEventListener("keydown", key, true);
  root.addEventListener("contextmenu", open);
  mark();
  const stops = [
    selection.subscribe(mark),
    sequence.subscribe(mark),
    watchRows(root, () => {
      marked = undefined;
      mark();
    }),
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
    order.stop();
    unsay();
    root.removeEventListener("pointerdown", hold, true);
    root.removeEventListener("click", press);
    root.removeEventListener("dblclick", named);
    root.removeEventListener("keydown", key, true);
    root.removeEventListener("contextmenu", open);
    menu.element.remove();
    menu.picker.remove();
    under.element.remove();
    adder.remove();
  };
}
