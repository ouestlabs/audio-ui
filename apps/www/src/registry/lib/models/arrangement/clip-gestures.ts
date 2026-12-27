import type { Glyph } from "@audio-ui/icons";
import {
  clipboard,
  clock,
  copy,
  duplicate,
  fade,
  insertTime,
  join,
  loop as loopGlyph,
  midi,
  noFades,
  pencil,
  power,
  reverse,
  scissors,
  split,
  trash,
} from "@audio-ui/icons/glyphs";
import { matchesShortcut } from "@ui-sdk/core";
import type { Clips } from "../clips";
import { openUnderTracks, refuseOtherKinds } from "../clips/clip-drag";
import {
  colorChoice,
  glyphOf,
  ITEM_CLASS,
  indicator,
  itemOf,
  make,
  POPUP_CLASS,
  placeOver,
  pointerMenu,
  separator,
} from "../menus";
import type { ModelCallResult } from "../model";
import type { ChangeOrigin } from "../parameter";
import type { Selection } from "../selection";
import type { Sequence } from "../sequence";
import { type Kinds, playsNotes } from "../sources";
import type { TimeCommand, TimeCommands } from "../time-commands";
import { type KeysFor, passToPage, sayKeys } from "../transport/keys";
import { isFreed, laneAt, nameField } from "./gestures";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const LANE = "[data-track]";
/** An automation lane's row's lane. */
const AUTOMATION_LANE = "[data-automation-of] [data-timeline-lane]";
const CLIP = '[data-slot="timeline-clip"]';
/** How many frames the focus waits for a clip just made to be drawn. */
const FOLLOW_FRAMES = 30;
/** The clip's own input, which holds its focus. */
const CLIP_INPUT = '[data-slot="timeline-clip-input"]';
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
  | "insertNotes"
  | "paste"
  | "remove"
  | "rename"
  | "reverse"
  | "split"
  | "unfade";

/** What only a clip of sound does: notes neither fade nor reverse. */
const SOUND_ONLY: ReadonlySet<Command> = new Set(["fade", "reverse", "unfade"]);

/** The keys over an arrangement's clips. */
export const clipShortcuts: Record<Command, string> = {
  activate: "0",
  consolidate: "Mod+J",
  copy: "Mod+C",
  cut: "Mod+X",
  duplicate: "Mod+D",
  fade: "Mod+Alt+F",
  insertNotes: "Mod+Shift+M",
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

/** The menu's items, in their order: `null` is a line between two groups. Glyphs are strokes on a 24 grid. */
const ITEMS: readonly ({
  glyph: Glyph;
  label: string;
  name: Command;
} | null)[] = [
  { glyph: midi, label: "Insert MIDI clip", name: "insertNotes" },
  null,
  { glyph: scissors, label: "Cut", name: "cut" },
  { glyph: copy, label: "Copy", name: "copy" },
  { glyph: clipboard, label: "Paste", name: "paste" },
  null,
  {
    glyph: split,
    label: "Split",
    name: "split",
  },
  {
    glyph: duplicate,
    label: "Duplicate",
    name: "duplicate",
  },
  {
    glyph: join,
    label: "Join",
    name: "consolidate",
  },
  null,
  { glyph: fade, label: "Fade", name: "fade" },
  { glyph: noFades, label: "Remove fades", name: "unfade" },
  null,
  { glyph: reverse, label: "Reverse", name: "reverse" },
  {
    glyph: power,
    label: "Deactivate",
    name: "activate",
  },
  {
    glyph: pencil,
    label: "Rename",
    name: "rename",
  },
  null,
  { glyph: trash, label: "Delete", name: "remove" },
];
/** The time commands, in the menu's Time. */
const TIME_ITEMS: readonly {
  glyph: Glyph;
  label: string;
  name: TimeCommand;
}[] = [
  {
    glyph: insertTime,
    label: "Insert silence",
    name: "insert",
  },
  { glyph: scissors, label: "Cut time", name: "cut" },
  { glyph: copy, label: "Copy time", name: "copy" },
  { glyph: clipboard, label: "Paste time", name: "paste" },
  { glyph: duplicate, label: "Duplicate time", name: "duplicate" },
  { glyph: trash, label: "Delete time", name: "remove" },
];
/** The clips' menu: it opens on a right-click or the menu key, at the pointer, over whatever is selected. */
function clipMenu(
  run: (command: Command) => void,
  color: (wanted: string) => void,
  runTime: (command: TimeCommand) => void,
  loop: () => void,
  closed: () => void,
  clipKeys: KeysFor<typeof clipShortcuts>,
  timeKeys: KeysFor<typeof timeShortcuts>
) {
  const { content, element, openAt } = pointerMenu("Clip", closed);
  const items = new Map<Command, HTMLElement>();
  for (const each of ITEMS) {
    if (!each) {
      content.appendChild(separator());
      continue;
    }
    const item = itemOf(each, clipKeys[each.name], each.name, () =>
      run(each.name)
    );
    items.set(each.name, item);
    content.appendChild(item);
  }
  // Time, after the clipboard's group: the same commands through every track.
  const timeItems = new Map<TimeCommand, HTMLElement>();
  const time = make("ui-menu-sub", "");
  time.appendChild(
    make("ui-menu-sub-trigger", ITEM_CLASS, [glyphOf(clock), "Time"])
  );
  time.appendChild(
    make(
      "ui-menu-sub-content",
      POPUP_CLASS,
      TIME_ITEMS.map((each) => {
        const item = itemOf(
          each,
          timeKeys[each.name],
          `time-${each.name}`,
          () => runTime(each.name)
        );
        timeItems.set(each.name, item);
        return item;
      })
    )
  );
  items.get("paste")?.insertAdjacentElement("afterend", time);
  const colors = colorChoice(element, color);
  items.get("rename")?.insertAdjacentElement("afterend", colors.item);
  // Loop, a switch after Reverse: checked while every clip meant loops.
  const looping = make("ui-menu-checkbox-item", `${ITEM_CLASS} pe-8`, [
    glyphOf(loopGlyph),
    "Loop",
    indicator(),
  ]);
  looping.setAttribute("value", "loop");
  looping.addEventListener("checkedchange", (event) => {
    event.stopPropagation();
    loop();
  });
  items.get("reverse")?.insertAdjacentElement("afterend", looping);
  return {
    element,
    picker: colors.element,
    open: (
      event: MouseEvent,
      now: {
        active: boolean;
        available: readonly TimeCommand[];
        color: string | null;
        copied: boolean;
        looped: boolean;
        /** Whether a stretch of time is selected on a track of notes, where a clip of notes can be made. */
        notes: boolean;
        some: boolean;
        /** Whether a clip of sound is among them: notes neither fade nor reverse. */
        sound: boolean;
      }
    ) => {
      const label = items.get("activate")?.querySelector("span");
      if (label) {
        label.textContent = now.active ? "Deactivate" : "Activate";
      }
      for (const [name, item] of items) {
        // With the marker alone there is a place to cut or to paste at, and nothing to change.
        const can =
          name === "paste" || name === "insertNotes"
            ? now[name === "paste" ? "copied" : "notes"]
            : (now.some || name === "split") &&
              (now.sound || !SOUND_ONLY.has(name));
        Object.assign(item, { disabled: !can });
      }
      for (const [name, item] of timeItems) {
        Object.assign(item, { disabled: !now.available.includes(name) });
      }
      Object.assign(colors.item, { disabled: !now.some });
      Object.assign(looping, { checked: now.looped, disabled: !now.some });
      colors.prepare(event, now.color);
      openAt(event);
    },
  };
}

/**
 * What is done to the clips of a whole arrangement, whatever draws it: the
 * keys (`clipShortcuts`), and the same in a menu a right-click on a lane
 * opens. They go to the clips selected or to the time selection; a clip
 * focused and not selected is the one meant. A double-click on a clip's title
 * bar, or F2, names it in place; on the bare lane of a track of notes, it
 * makes an empty clip a bar long. The time commands have their keys
 * (`timeShortcuts`) and the menu's Time, through every track. With `kinds`, a
 * clip held passes over the tracks of the other kind. `shortcuts` gives the
 * commands other keys, the clips' (`clips`) and the time's (`time`). Returns
 * how to stop.
 */
export function bindClips(
  root: HTMLElement,
  models: {
    clips: Clips;
    /** Makes a clip of notes of its own over the time selected on each track of notes: without it, the menu has no Insert MIDI clip. */
    insertNotes?: (origin: ChangeOrigin) => ModelCallResult;
    /** Makes one over the bar at a place, in beats, on a track of notes: without it, a double-click on a bare lane makes none. */
    insertNotesAt?: (
      place: { at: number; track: string },
      origin: ChangeOrigin
    ) => ModelCallResult;
    kinds?: Kinds;
    selection: Selection;
    sequence: Sequence;
    time: TimeCommands;
  },
  {
    clips: clipKeys = clipShortcuts,
    time: timeKeys = timeShortcuts,
  }: {
    clips?: KeysFor<typeof clipShortcuts>;
    time?: KeysFor<typeof timeShortcuts>;
  } = {}
) {
  const { clips, kinds, selection, sequence, time } = models;

  const clipAt = (target: Element | null) => {
    const id = target?.closest(CLIP)?.getAttribute("data-clip");
    return sequence.get().find((item) => item.id === id);
  };
  const nodeOf = (id: string) =>
    root.querySelector<HTMLElement>(`${CLIP}[data-clip="${CSS.escape(id)}"]`);

  /** The clip a command went on from, until the focus has followed the selection it made: a key meanwhile means the selection. */
  let left: string | undefined;

  /** The clips meant: none given is what is selected. */
  const meant = (target: Element | null) => {
    const clip = clipAt(target);
    return clip &&
      clip.id !== left &&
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

  /** The place under the pointer on a lane, in beats. */
  const beatAt = (lane: Element, event: MouseEvent) => {
    const rect = lane.getBoundingClientRect();
    return (
      ((event.clientX - rect.left) / Math.max(rect.width, 1)) *
      sequence.length()
    );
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
    node.appendChild(host);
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

  /** The focus goes with the selection, once what it holds now is drawn: a copy made from the clip focused is the clip the next key means. */
  const followSelection = () => {
    const from = clipAt(document.activeElement)?.id;
    const following = left !== undefined;
    left =
      from !== undefined &&
      sequence.selection().length > 0 &&
      !sequence.selection().includes(from)
        ? from
        : undefined;
    if (left === undefined || following) {
      return;
    }
    let frames = FOLLOW_FRAMES;
    const follow = () => {
      const [first] = sequence.selection();
      // The focus taken elsewhere since, or the selection let go.
      if (first === undefined || clipAt(document.activeElement)?.id !== left) {
        left = undefined;
        return;
      }
      const input = nodeOf(first)?.querySelector<HTMLElement>(CLIP_INPUT);
      frames -= 1;
      if (input || frames === 0) {
        left = undefined;
        input?.focus({ preventScroll: true });
      } else {
        requestAnimationFrame(follow);
      }
    };
    requestAnimationFrame(follow);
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
    if (command === "insertNotes") {
      models.insertNotes?.(origin);
      keepFocus();
      return;
    }
    // Over each stretch selected, the last first, one step.
    selection.acrossStretches(() => {
      if (command === "split" || command === "fade") {
        clips[command](undefined, asked, origin);
      } else if (command === "activate") {
        clips.activate(undefined, asked, origin);
      } else if (command === "paste") {
        clips.paste(undefined, origin);
      } else {
        clips[command](asked, origin);
      }
    });
    keepFocus();
    followSelection();
  };

  const runTime = (command: TimeCommand, source: "keyboard" | "mouse") => {
    const origin = { source };
    selection.acrossStretches(() => {
      if (command === "insert") {
        time.insert(undefined, undefined, origin);
      } else if (command === "paste") {
        time.paste(undefined, origin);
      } else {
        time[command](undefined, undefined, origin);
      }
    });
    keepFocus();
  };

  /** Once the menu has closed and given the focus back, so a name's field keeps it. */
  const later = (then: () => void) =>
    requestAnimationFrame(() => requestAnimationFrame(then));
  const menu = clipMenu(
    (command) => later(() => run(command, undefined, "mouse")),
    (wanted) => clips.color(wanted, undefined, { source: "mouse" }),
    (command) => later(() => runTime(command, "mouse")),
    () => later(() => clips.loop(undefined, undefined, { source: "mouse" })),
    keepFocus,
    clipKeys,
    timeKeys
  );

  const key = (event: KeyboardEvent) => {
    const target = event.target as Element | null;
    if (!target || target.closest(TYPED)) {
      return;
    }
    // The time's keys are an automation lane's too: through every track.
    const onLane = target.closest(LANE);
    if (!(onLane || target.closest(AUTOMATION_LANE))) {
      return;
    }
    const timed = (Object.keys(timeShortcuts) as TimeCommand[]).find((name) =>
      matchesShortcut(event, timeKeys[name])
    );
    if (timed) {
      event.preventDefault();
      event.stopPropagation();
      runTime(timed, "keyboard");
      return;
    }
    if (!onLane) {
      return;
    }
    const command = (Object.keys(clipShortcuts) as Command[]).find((name) =>
      matchesShortcut(event, clipKeys[name])
    );
    // The timeline deletes a clip by its own Delete, which does nothing here once the key is another.
    if (
      !command &&
      target.closest(CLIP) &&
      !target.closest(FADE_HANDLES) &&
      isFreed(event, clipShortcuts.remove, clipKeys.remove)
    ) {
      passToPage(event);
      return;
    }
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
    const lane = target && laneAt(root, target);
    if (!(target && lane) || target.closest(TYPED)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const clip = clipAt(target);
    const track = lane.getAttribute("data-track") as string;
    const at = beatAt(lane, event);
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
    placeOver(root, menu.element, menu.picker);
    menu.open(event, {
      active: now.some((item) => !item.muted),
      available: time.available(),
      color: same && first ? (first.color ?? "none") : null,
      copied: Boolean(clips.clipboard?.get()),
      looped:
        now.length > 0 && now.every((item) => clips.loopOf(item) !== undefined),
      notes: Boolean(
        models.insertNotes &&
          range &&
          tracks.some((each) => playsNotes(kinds?.lane(each)))
      ),
      some: now.length > 0,
      sound: now.some((item) => kinds?.clip(item) !== "midi"),
    });
  };

  // A press on one of several clips keeps them all, to drag them; let go where it was, it selects that one.
  let pressedAt: [number, number] | undefined;
  const pressed = (event: PointerEvent) => {
    const target = event.target as Element | null;
    pressedAt = [event.clientX, event.clientY];
    if (
      event.button === 0 &&
      target?.closest(CLIP_HEADER) &&
      !target.closest(TYPED)
    ) {
      openUnderTracks(root, event.pointerId);
      const clip = clipAt(target);
      if (clip && kinds) {
        refuseOtherKinds(root, clip, kinds, event.pointerId);
      }
    }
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
      return;
    }
    const lane = target?.closest(LANE);
    const track = lane?.getAttribute("data-track");
    const plain = !(event.shiftKey || event.metaKey || event.ctrlKey);
    if (lane && track && plain && !target?.closest(`${CLIP}, ${TYPED}`)) {
      models.insertNotesAt?.(
        { at: beatAt(lane, event), track },
        { source: "mouse" }
      );
    }
  };

  const said = [sayKeys(root, clipKeys), sayKeys(root, timeKeys)];
  root.addEventListener("keydown", key, true);
  root.addEventListener("contextmenu", open, true);
  root.addEventListener("pointerdown", pressed, true);
  root.addEventListener("click", clicked);
  root.addEventListener("dblclick", doubleClick, true);
  return () => {
    for (const unsay of said) {
      unsay();
    }
    root.removeEventListener("keydown", key, true);
    root.removeEventListener("contextmenu", open, true);
    root.removeEventListener("pointerdown", pressed, true);
    root.removeEventListener("click", clicked);
    root.removeEventListener("dblclick", doubleClick, true);
    menu.element.remove();
    menu.picker.remove();
  };
}
