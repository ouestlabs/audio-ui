import "@ui-sdk/web/menu";
import {
  ariaKeyshortcuts,
  formatShortcut,
  matchesShortcut,
} from "@ui-sdk/core";
import { CLIP_HUES } from "@/models/arrangement/clip-look";
import { nameField } from "@/models/arrangement/gestures";
import type { Clips } from "@/models/clips";
import type { Selection } from "@/models/selection";
import { CLIP_COLORS, type ClipColor, type Sequence } from "@/models/sequence";

const TYPED = 'input:not([type="range"]), textarea, select, [contenteditable]';
const LANE = "[data-track]";
const CLIP = '[data-slot="timeline-clip"]';
const CLIP_HEADER = '[data-slot="timeline-clip-header"]';
const FADE_HANDLES =
  '[data-slot="timeline-clip-fade-in-handle"], [data-slot="timeline-clip-fade-out-handle"]';
const SVG = "http://www.w3.org/2000/svg";

type Command =
  | "activate"
  | "consolidate"
  | "duplicate"
  | "remove"
  | "rename"
  | "reverse"
  | "split";

/** The keys over an arrangement's clips. */
export const clipShortcuts: Record<Command, string> = {
  activate: "0",
  consolidate: "Mod+J",
  duplicate: "Mod+D",
  remove: "Delete",
  rename: "F2",
  reverse: "R",
  split: "Mod+E",
};

/** The menu's items, in their order: `null` is a line between two groups. Glyphs are strokes on a 24 grid. */
const ITEMS: readonly ({
  glyph: string;
  label: string;
  name: Command;
} | null)[] = [
  {
    glyph: "M12 3v18M8 8l-4 4 4 4M16 8l4 4-4 4",
    label: "Split",
    name: "split",
  },
  {
    glyph: "M9 9h11v11H9zM15 9V4H4v11h5",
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
  {
    glyph: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13",
    label: "Delete",
    name: "remove",
  },
];
const COLOR_GLYPH =
  "M12 4c3.5 4 5.5 6.6 5.5 9.5a5.5 5.5 0 0 1-11 0C6.5 10.6 8.5 8 12 4z";
const CHECK_GLYPH = "M5 12l5 5L19 7";

const POPUP_CLASS =
  "origin-(--transform-origin) dark isolate rounded-lg border-0 bg-popover/70 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none backdrop-blur-2xl backdrop-saturate-150 max-h-(--available-height) min-w-44 overflow-y-auto overscroll-contain scrollbar-none p-1 transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none data-starting-style:scale-95 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0";
const ITEM_CLASS =
  "relative flex! w-full cursor-default select-none items-center gap-2 rounded-md px-1.5 py-1 outline-none data-highlighted:bg-foreground/10 data-open:bg-foreground/10 data-disabled:opacity-50";

function glyphOf(path: string) {
  const svg = document.createElementNS(SVG, "svg");
  for (const [name, value] of Object.entries({
    "aria-hidden": "true",
    class: "size-4 shrink-0",
    fill: "none",
    stroke: "currentColor",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "stroke-width": "1.75",
    viewBox: "0 0 24 24",
  })) {
    svg.setAttribute(name, value);
  }
  const drawn = document.createElementNS(SVG, "path");
  drawn.setAttribute("d", path);
  svg.append(drawn);
  return svg;
}

function make(
  tag: string,
  className: string,
  children: readonly (Node | string)[] = []
) {
  const element = document.createElement(tag);
  if (className) {
    element.setAttribute("class", className);
  }
  element.append(...children);
  return element;
}

/** The clips' menu: it opens on a right-click or the menu key, at the pointer, over whatever is selected. */
function clipMenu(
  run: (command: Command) => void,
  color: (wanted: string) => void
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
    const label = make("span", "", [each.label]);
    const item = make("ui-menu-item", ITEM_CLASS, [
      glyphOf(each.glyph),
      label,
      make("span", "ms-auto ps-6 text-muted-foreground text-xs", [
        formatShortcut(clipShortcuts[each.name]),
      ]),
    ]);
    item.setAttribute("value", each.name);
    item.addEventListener("select", () => run(each.name));
    items.set(each.name, item);
    content.append(item);
  }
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
      now: { active: boolean; color: string | null; some: boolean }
    ) => {
      const label = items.get("activate")?.querySelector("span");
      if (label) {
        label.textContent = now.active ? "Deactivate" : "Activate";
      }
      for (const [name, item] of items) {
        // With the marker alone there is a place to cut, and nothing to change.
        Object.assign(item, { disabled: !now.some && name !== "split" });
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
 * bar, or F2, names it in place. Returns how to stop.
 */
export function bindClips(
  root: HTMLElement,
  models: { clips: Clips; selection: Selection; sequence: Sequence }
) {
  const { clips, selection, sequence } = models;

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
    if (command === "split") {
      clips.split(undefined, asked, origin);
    } else if (command === "activate") {
      clips.activate(undefined, asked, origin);
    } else {
      clips[command](asked, origin);
    }
    keepFocus();
  };

  const menu = clipMenu(
    // Once the menu has closed and given the focus back, so a name's field keeps it.
    (command) =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => run(command, undefined, "mouse"))
      ),
    (wanted) => clips.color(wanted, undefined, { source: "mouse" })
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
    const command = (Object.keys(clipShortcuts) as Command[]).find(
      (name) =>
        matchesShortcut(event, clipShortcuts[name]) ||
        (name === "remove" && matchesShortcut(event, "Backspace"))
    );
    // A locator, a change of the meter and a fade have their own Delete and their own names.
    if (
      !(command && target.closest(LANE)) ||
      (command === "remove" && target.closest(FADE_HANDLES))
    ) {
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
      sequence.spec.length;
    const { range, tracks } = selection.get();
    const inRange =
      range && tracks.includes(track) && at >= range[0] && at <= range[1];
    if (clip && !inRange && !sequence.selection().includes(clip.id)) {
      selection.selectClips([clip.id], { source: "mouse" });
    } else if (!(clip || inRange)) {
      selection.place(Math.min(sequence.spec.length, Math.max(0, at)), track, {
        source: "mouse",
      });
    }
    const now = held(undefined);
    const [first] = now;
    const same = now.every((item) => item.color === first?.color);
    menu.open(event, {
      active: now.some((item) => !item.muted),
      color: same && first ? (first.color ?? "none") : null,
      some: now.length > 0,
    });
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

  const said = root.getAttribute("aria-keyshortcuts");
  root.setAttribute(
    "aria-keyshortcuts",
    [
      said,
      ...Object.values(clipShortcuts).map((each) => ariaKeyshortcuts(each)),
    ]
      .filter(Boolean)
      .join(" ")
  );
  root.addEventListener("keydown", key, true);
  root.addEventListener("contextmenu", open, true);
  root.addEventListener("dblclick", doubleClick, true);
  return () => {
    root.removeEventListener("keydown", key, true);
    root.removeEventListener("contextmenu", open, true);
    root.removeEventListener("dblclick", doubleClick, true);
    menu.element.remove();
  };
}
