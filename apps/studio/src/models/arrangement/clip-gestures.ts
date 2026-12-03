import { formatShortcut, matchesShortcut } from "@ui-sdk/core";
import { CLIP_HUES } from "@/models/arrangement/clip-look";
import { nameField, sayKeys } from "@/models/arrangement/gestures";
import {
  CHECK_GLYPH,
  glyphOf,
  ITEM_CLASS,
  make,
  POPUP_CLASS,
} from "@/models/arrangement/menu-parts";
import type { Clips } from "@/models/clips";
import type { Selection } from "@/models/selection";
import { CLIP_COLORS, type ClipColor, type Sequence } from "@/models/sequence";
import type { TimeCommand, TimeCommands } from "@/models/time-commands";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const LANE = "[data-track]";
const CLIP = '[data-slot="timeline-clip"]';
const CLIP_HEADER = '[data-slot="timeline-clip-header"]';
const FADE_HANDLES =
  '[data-slot="timeline-clip-fade-in-handle"], [data-slot="timeline-clip-fade-out-handle"]';

/** How far a pointer goes, in px, before a press is a drag. */
const CLICK_SLOP = 3;

type Command =
  | "activate"
  | "consolidate"
  | "copy"
  | "cut"
  | "duplicate"
  | "fade"
  | "paste"
  | "remove"
  | "rename"
  | "reverse"
  | "split"
  | "unfade";

/** The keys over an arrangement's clips. */
export const clipShortcuts: Record<Command, string> = {
  activate: "0",
  consolidate: "Mod+J",
  copy: "Mod+C",
  cut: "Mod+X",
  duplicate: "Mod+D",
  fade: "Mod+Alt+F",
  paste: "Mod+V",
  remove: "Delete Backspace",
  rename: "F2",
  reverse: "R",
  split: "Mod+E",
  unfade: "Mod+Alt+Backspace",
};

/** The keys of the time commands, through every track: Shift makes a clip's command the time's. */
export const timeShortcuts: Record<TimeCommand, string> = {
  copy: "Mod+Shift+C",
  cut: "Mod+Shift+X",
  duplicate: "Mod+Shift+D",
  insert: "Mod+I",
  paste: "Mod+Shift+V",
  remove: "Mod+Shift+Delete Mod+Shift+Backspace",
};

/** Glyphs a clip's command and the time's share: strokes on a 24 grid. */
const CUT_GLYPH =
  "M4 6.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M4 17.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M8.5 8 20 18M8.5 16 20 6";
const COPY_GLYPH = "M8 4h12v12H8zM4 8v12h12";
const PASTE_GLYPH = "M9 3h6v3H9zM9 4.5H5v16h14v-16h-4";
const DUPLICATE_GLYPH = "M9 9h11v11H9zM15 9V4H4v11h5";
const DELETE_GLYPH = "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13";

/** The menu's items, in their order: `null` is a line between two groups. Glyphs are strokes on a 24 grid. */
const ITEMS: readonly ({
  glyph: string;
  label: string;
  name: Command;
} | null)[] = [
  { glyph: CUT_GLYPH, label: "Cut", name: "cut" },
  { glyph: COPY_GLYPH, label: "Copy", name: "copy" },
  { glyph: PASTE_GLYPH, label: "Paste", name: "paste" },
  null,
  {
    glyph: "M12 3v18M8 8l-4 4 4 4M16 8l4 4-4 4",
    label: "Split",
    name: "split",
  },
  {
    glyph: DUPLICATE_GLYPH,
    label: "Duplicate",
    name: "duplicate",
  },
  {
    glyph:
      "M3 6v12M21 6v12M6 12h5M9 9.5l2.5 2.5L9 14.5M18 12h-5M15 9.5 12.5 12l2.5 2.5",
    label: "Join",
    name: "consolidate",
  },
  null,
  { glyph: "M3 18 9 7h6l6 11", label: "Fade", name: "fade" },
  { glyph: "M4 18V7h16v11", label: "Remove fades", name: "unfade" },
  null,
  { glyph: "M20 12H5M10 7l-5 5 5 5", label: "Reverse", name: "reverse" },
  {
    glyph: "M12 4v8M7.8 7.2a7 7 0 1 0 8.4 0",
    label: "Deactivate",
    name: "activate",
  },
  {
    glyph: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
    label: "Rename",
    name: "rename",
  },
  null,
  { glyph: DELETE_GLYPH, label: "Delete", name: "remove" },
];
/** The time commands, in the menu's Time. */
const TIME_ITEMS: readonly {
  glyph: string;
  label: string;
  name: TimeCommand;
}[] = [
  {
    glyph: "M12 4v16M9 12H3M6 9l-3 3 3 3M15 12h6M18 9l3 3-3 3",
    label: "Insert silence",
    name: "insert",
  },
  { glyph: CUT_GLYPH, label: "Cut time", name: "cut" },
  { glyph: COPY_GLYPH, label: "Copy time", name: "copy" },
  { glyph: PASTE_GLYPH, label: "Paste time", name: "paste" },
  { glyph: DUPLICATE_GLYPH, label: "Duplicate time", name: "duplicate" },
  { glyph: DELETE_GLYPH, label: "Delete time", name: "remove" },
];
const COLOR_GLYPH =
  "M12 4c3.5 4 5.5 6.6 5.5 9.5a5.5 5.5 0 0 1-11 0C6.5 10.6 8.5 8 12 4z";

/** An item of the menu: its glyph, its label and its keys. */
function itemOf(
  each: { glyph: string; label: string },
  keys: string,
  value: string,
  select: () => void
) {
  const item = make("ui-menu-item", ITEM_CLASS, [
    glyphOf(each.glyph),
    make("span", "", [each.label]),
    make("span", "ms-auto ps-6 text-muted-foreground text-xs", [
      formatShortcut(keys),
    ]),
  ]);
  item.setAttribute("value", value);
  item.addEventListener("select", select);
  return item;
}

/** The clips' menu: it opens on a right-click or the menu key, at the pointer, over whatever is selected. */
function clipMenu(
  run: (command: Command) => void,
  color: (wanted: string) => void,
  runTime: (command: TimeCommand) => void
) {
  const menu = make("ui-menu", "");
  const trigger = make("ui-menu-context-trigger", "fixed size-0");
  trigger.setAttribute("aria-hidden", "true");
  trigger.setAttribute("tabindex", "-1");
  const content = make("ui-menu-content", POPUP_CLASS);
  content.setAttribute("aria-label", "Clip");
  const items = new Map<Command, HTMLElement>();
  for (const each of ITEMS) {
    if (!each) {
      content.append(
        make("ui-menu-separator", "-mx-1 my-1 block h-px bg-border")
      );
      continue;
    }
    const item = itemOf(each, clipShortcuts[each.name], each.name, () =>
      run(each.name)
    );
    items.set(each.name, item);
    content.append(item);
  }
  // Time, after the clipboard's group: the same commands through every track.
  const timeItems = new Map<TimeCommand, HTMLElement>();
  const time = make("ui-menu-sub", "");
  time.append(
    make("ui-menu-sub-trigger", ITEM_CLASS, [
      glyphOf("M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0"),
      "Time",
    ]),
    make(
      "ui-menu-sub-content",
      POPUP_CLASS,
      TIME_ITEMS.map((each) => {
        const item = itemOf(
          each,
          timeShortcuts[each.name],
          `time-${each.name}`,
          () => runTime(each.name)
        );
        timeItems.set(each.name, item);
        return item;
      })
    )
  );
  items.get("paste")?.after(time);
  const sub = make("ui-menu-sub", "");
  const choices = make("ui-menu-radio-group", "");
  for (const name of ["none", ...CLIP_COLORS]) {
    const swatch = make("span", "size-3 shrink-0 bg-foreground");
    if (name !== "none") {
      swatch.style.backgroundColor = CLIP_HUES[name as ClipColor];
    }
    const choice = make("ui-menu-radio-item", `${ITEM_CLASS} pe-8 capitalize`, [
      swatch,
      name,
      make(
        "ui-menu-item-indicator",
        "absolute inset-e-2 flex size-4 items-center justify-center",
        [glyphOf(CHECK_GLYPH)]
      ),
    ]);
    choice.setAttribute("value", name);
    choice.setAttribute("close-on-select", "");
    choices.append(choice);
  }
  choices.addEventListener("valuechange", (event) => {
    event.stopPropagation();
    color(String((event as CustomEvent<{ value: unknown }>).detail.value));
  });
  sub.append(
    make("ui-menu-sub-trigger", ITEM_CLASS, [glyphOf(COLOR_GLYPH), "Colour"]),
    make("ui-menu-sub-content", POPUP_CLASS, [choices])
  );
  items.get("rename")?.after(sub);
  menu.append(trigger, content);
  return {
    element: menu,
    open: (
      event: MouseEvent,
      now: {
        active: boolean;
        available: readonly TimeCommand[];
        color: string | null;
        copied: boolean;
        some: boolean;
      }
    ) => {
      const label = items.get("activate")?.querySelector("span");
      if (label) {
        label.textContent = now.active ? "Deactivate" : "Activate";
      }
      for (const [name, item] of items) {
        // With the marker alone there is a place to cut or to paste at, and nothing to change.
        const can =
          name === "paste" ? now.copied : now.some || name === "split";
        Object.assign(item, { disabled: !can });
      }
      for (const [name, item] of timeItems) {
        Object.assign(item, { disabled: !now.available.includes(name) });
      }
      Object.assign(sub.firstElementChild as Element, { disabled: !now.some });
      Object.assign(choices, { value: now.color });
      trigger.dispatchEvent(
        new MouseEvent("contextmenu", {
          bubbles: false,
          button: 2,
          cancelable: true,
          clientX: event.clientX,
          clientY: event.clientY,
        })
      );
    },
  };
}

/**
 * What is done to the clips of a whole arrangement, whatever draws it: the
 * keys (`clipShortcuts`), and the same in a menu a right-click on a lane
 * opens. They go to the clips selected or to the time selection; a clip
 * focused and not selected is the one meant. A double-click on a clip's title
 * bar, or F2, names it in place. The time commands have their keys
 * (`timeShortcuts`) and the menu's Time, through every track. Returns how to
 * stop.
 */
export function bindClips(
  root: HTMLElement,
  models: {
    clips: Clips;
    selection: Selection;
    sequence: Sequence;
    time: TimeCommands;
  }
) {
  const { clips, selection, sequence, time } = models;

  const clipAt = (target: Element | null) => {
    const id = target?.closest(CLIP)?.getAttribute("data-clip");
    return sequence.get().find((item) => item.id === id);
  };
  const nodeOf = (id: string) =>
    root.querySelector<HTMLElement>(`${CLIP}[data-clip="${CSS.escape(id)}"]`);

  /** The clips meant: none given is what is selected. */
  const meant = (target: Element | null) => {
    const clip = clipAt(target);
    return clip &&
      !sequence.selection().includes(clip.id) &&
      !selection.get().range
      ? [clip.id]
      : undefined;
  };
  /** The clips an action would go to, whole. */
  const held = (asked: readonly string[] | undefined) => {
    const ids = asked ?? sequence.selection();
    if (ids.length > 0) {
      return sequence.get().filter((item) => ids.includes(item.id));
    }
    const { range, tracks } = selection.get();
    return range
      ? sequence
          .get()
          .filter(
            (item) =>
              tracks.includes(item.lane) &&
              item.start < range[1] &&
              item.start + item.length > range[0]
          )
      : [];
  };

  /** The keys stay over the arrangement when the element they came from is gone. */
  const keepFocus = () =>
    requestAnimationFrame(() => {
      const { activeElement } = document;
      if (
        !activeElement ||
        activeElement === document.body ||
        menu.element.contains(activeElement)
      ) {
        root
          .querySelector<HTMLElement>('[aria-label="Insert marker"]')
          ?.focus({ preventScroll: true });
      }
    });

  const rename = (asked: readonly string[] | undefined) => {
    const [first] = held(asked);
    const node = first && nodeOf(first.id);
    if (!(first && node)) {
      return;
    }
    const host = document.createElement("span");
    host.className =
      "absolute inset-x-0 top-0 z-50 flex h-5 items-center bg-background px-1.5 text-foreground";
    node.append(host);
    nameField(
      host,
      first.name ?? "",
      (name) => {
        host.remove();
        if (name?.trim() && name.trim() !== first.name) {
          clips.rename(name, asked, { source: "keyboard" });
        }
        keepFocus();
      },
      "Clip name"
    );
  };

  const run = (
    command: Command,
    asked: readonly string[] | undefined,
    source: "keyboard" | "mouse"
  ) => {
    const origin = { source };
    if (command === "rename") {
      rename(asked);
      return;
    }
    if (command === "split" || command === "fade") {
      clips[command](undefined, asked, origin);
    } else if (command === "activate") {
      clips.activate(undefined, asked, origin);
    } else if (command === "paste") {
      clips.paste(undefined, origin);
    } else {
      clips[command](asked, origin);
    }
    keepFocus();
  };

  const runTime = (command: TimeCommand, source: "keyboard" | "mouse") => {
    const origin = { source };
    if (command === "insert") {
      time.insert(undefined, undefined, origin);
    } else if (command === "paste") {
      time.paste(undefined, origin);
    } else {
      time[command](undefined, undefined, origin);
    }
    keepFocus();
  };

  /** Once the menu has closed and given the focus back, so a name's field keeps it. */
  const later = (then: () => void) =>
    requestAnimationFrame(() => requestAnimationFrame(then));
  const menu = clipMenu(
    (command) => later(() => run(command, undefined, "mouse")),
    (wanted) => clips.color(wanted, undefined, { source: "mouse" }),
    (command) => later(() => runTime(command, "mouse"))
  );
  // Out of the arrangement, whose keys are not the menu's.
  menu.element.addEventListener("openchangecomplete", (event) => {
    if (!(event as CustomEvent<{ value: boolean }>).detail.value) {
      keepFocus();
    }
  });
  menu.element.setAttribute("data-agent-hidden", "");
  document.body.append(menu.element);

  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (!target || target.closest(TYPED)) {
      return;
    }
    if (!target.closest(LANE)) {
      return;
    }
    const timed = (Object.keys(timeShortcuts) as TimeCommand[]).find((name) =>
      matchesShortcut(event, timeShortcuts[name])
    );
    if (timed) {
      event.preventDefault();
      event.stopPropagation();
      runTime(timed, "keyboard");
      return;
    }
    const command = (Object.keys(clipShortcuts) as Command[]).find((name) =>
      matchesShortcut(event, clipShortcuts[name])
    );
    // A locator, a change of the meter and a fade have their own Delete and their own names.
    if (!command || (command === "remove" && target.closest(FADE_HANDLES))) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    run(command, meant(target), "keyboard");
  };

  const open = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const lane = target?.closest(LANE);
    if (!(target && lane) || target.closest(TYPED)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const clip = clipAt(target);
    const track = lane.getAttribute("data-track") as string;
    const rect = lane.getBoundingClientRect();
    const at =
      ((event.clientX - rect.left) / Math.max(rect.width, 1)) *
      sequence.length();
    const { range, tracks } = selection.get();
    const inRange =
      range && tracks.includes(track) && at >= range[0] && at <= range[1];
    if (clip && !inRange && !sequence.selection().includes(clip.id)) {
      selection.selectClips([clip.id], { source: "mouse" });
    } else if (!(clip || inRange)) {
      selection.place(Math.min(sequence.length(), Math.max(0, at)), track, {
        source: "mouse",
      });
    }
    const now = held(undefined);
    const [first] = now;
    const same = now.every((item) => item.color === first?.color);
    menu.open(event, {
      active: now.some((item) => !item.muted),
      available: time.available(),
      color: same && first ? (first.color ?? "none") : null,
      copied: Boolean(clips.clipboard?.get()),
      some: now.length > 0,
    });
  };

  // A press on one of several clips keeps them all, to drag them; let go where it was, it selects that one.
  let pressedAt: [number, number] | undefined;
  const pressed = (event: PointerEvent) => {
    pressedAt = [event.clientX, event.clientY];
  };
  const clicked = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const clip = target?.closest(CLIP_HEADER) && clipAt(target);
    const still =
      pressedAt &&
      Math.hypot(event.clientX - pressedAt[0], event.clientY - pressedAt[1]) <
        CLICK_SLOP;
    const plain = !(event.shiftKey || event.metaKey || event.ctrlKey);
    if (clip && still && plain && sequence.selection().length > 1) {
      selection.selectClips([clip.id], { source: "mouse" });
    }
  };

  const doubleClick = (event: MouseEvent) => {
    const target = event.target as Element | null;
    const clip = target?.closest(CLIP_HEADER) && clipAt(target);
    if (clip) {
      event.preventDefault();
      event.stopPropagation();
      rename([clip.id]);
    }
  };

  sayKeys(root, clipShortcuts);
  sayKeys(root, timeShortcuts);
  root.addEventListener("keydown", key, true);
  root.addEventListener("contextmenu", open, true);
  root.addEventListener("pointerdown", pressed, true);
  root.addEventListener("click", clicked);
  root.addEventListener("dblclick", doubleClick, true);
  return () => {
    root.removeEventListener("keydown", key, true);
    root.removeEventListener("contextmenu", open, true);
    root.removeEventListener("pointerdown", pressed, true);
    root.removeEventListener("click", clicked);
    root.removeEventListener("dblclick", doubleClick, true);
    menu.element.remove();
  };
}
