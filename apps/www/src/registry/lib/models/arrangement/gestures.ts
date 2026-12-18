import { ariaKeyshortcuts, matchesShortcut } from "@ui-sdk/core";
import {
  scrollParent,
  seenRows,
} from "@/registry/primitives/timeline/edge-scroll";

/** The marker name field wears the registry's input, as small as a marker. */
export const MARKER_NAME_CLASS =
  "h-full w-24 min-w-0 border-0 bg-background p-0 text-xs outline-none";

/**
 * The loop on the markers' band: a thin bar along its top, its edges standing
 * at its ends, the rest of the band left to the markers. The strip it is
 * taken by is a little taller than the bar it draws.
 */
export const LOOP_CLASS =
  "bottom-auto h-2 bg-transparent hover:bg-transparent before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-primary/70 hover:before:bg-primary data-dragging:before:bg-primary *:data-[slot=timeline-region-extent]:hidden";
/** A loop switched off: its bar paler. */
export const LOOP_OFF_CLASS = "before:bg-primary/25 hover:before:bg-primary/40";

/** The head's corner over the track headers, the same in every view: the grid's menu, then, beside the ruler, the start's signature and tempo. */
export const HEAD_CORNER_CLASS =
  "sticky left-0 z-20 flex min-h-6 shrink-0 flex-col self-stretch border-foreground/20 border-e bg-background text-muted-foreground text-xs tabular-nums";
/** Where `bindMeterLane` puts the start's signature and tempo: under the grid's menu, as tall as the ruler beside it. */
export const METER_START_CLASS = "flex h-5 shrink-0 items-stretch ps-3.5";

/** What a key does in the name field: keep the name (Enter), or give it up (Escape). */
export const nameKey = (key: string) =>
  ({ Enter: "keep", Escape: "cancel" })[key as "Enter" | "Escape"];

/**
 * A field for a marker's name, put in `host`: Enter or leaving it keeps the
 * name, Escape gives it up, and a press in it is its own, not the marker's
 * drag. It calls `done` once, with the name or `undefined`. Returns the field.
 */
export function nameField(
  host: HTMLElement,
  name: string,
  done: (name: string | undefined) => void,
  label = "Marker name",
  className = MARKER_NAME_CLASS
) {
  const input = document.createElement("input");
  input.setAttribute("aria-label", label);
  input.setAttribute("class", className);
  input.setAttribute("data-slot", "input");
  input.value = name;
  let finished = false;
  const finish = (value: string | undefined) => {
    if (!finished) {
      finished = true;
      done(value);
    }
  };
  input.addEventListener("pointerdown", (event) => event.stopPropagation());
  input.addEventListener("keydown", (event) => {
    event.stopPropagation();
    const what = nameKey(event.key);
    if (what === "keep") {
      finish(input.value);
    } else if (what === "cancel") {
      finish(undefined);
    }
  });
  input.addEventListener("blur", () => finish(input.value));
  host.replaceChildren(input);
  input.focus();
  input.select();
  return input;
}

/**
 * The lane a pointer is on. Under the last track the grid goes on
 * (`data-under-tracks`), and what is pressed there is on the last one.
 */
export const laneAt = (root: HTMLElement, target: Element) =>
  target.closest("[data-under-tracks] [data-timeline-lane]")
    ? [...root.querySelectorAll<HTMLElement>("[data-track]")].at(-1)
    : target.closest<HTMLElement>("[data-track]");

/** The names that take the keys, in the rows' order: a track's, a take lane's, an automation lane's. */
const NAMES = "[data-track-label], [data-take-label], [data-automation-label]";

/**
 * The name above or below `from` among every row's, and the lane it selects:
 * a track's or a take lane's, none for an automation lane's.
 */
export function nameBeside(root: HTMLElement, from: Element, by: -1 | 1) {
  const names = [...root.querySelectorAll<HTMLElement>(NAMES)];
  const name = names[names.indexOf(from.closest(NAMES) as HTMLElement) + by];
  if (!name) {
    return;
  }
  const lane = name.matches("[data-automation-label]")
    ? undefined
    : (name
        .closest("[data-track-name]")
        ?.querySelector("[data-track]")
        ?.getAttribute("data-track") ?? undefined);
  return { lane, name };
}

/** Scrolls the tracks to the one `lane` is of, when it is out of sight. */
export function revealTrack(lane: Element) {
  const view = scrollParent(lane, "y");
  if (!view) {
    return;
  }
  const [top, bottom] = seenRows(view);
  const box = lane.getBoundingClientRect();
  if (box.top < top) {
    view.scrollTop -= top - box.top;
  } else if (box.bottom > bottom) {
    // One taller than the view is shown from its top.
    view.scrollTop += Math.min(box.bottom - bottom, box.top - top);
  }
}

/** Alt with plus and with minus, a row a step taller and a step shorter, over the headers and the lanes. */
export const HEIGHT_SHORTCUTS = { shorter: "Alt+-", taller: "Alt+Plus" };
/** The characters those keys type: with Alt, a Mac types others, and where a key is differs from one keyboard to the next. */
const TALLER = new Set(["+", "=", "\u00b1", "\u2260"]);
const SHORTER = new Set(["-", "_", "\u2013", "\u2014"]);

/** Whether a key makes a row a step taller (`1`) or shorter (`-1`), or neither (`0`): Alt with plus or minus. */
export function heightStepOf(event: KeyboardEvent): -1 | 0 | 1 {
  if (!event.altKey || event.ctrlKey || event.metaKey) {
    return 0;
  }
  if (TALLER.has(event.key)) {
    return 1;
  }
  return SHORTER.has(event.key) ? -1 : 0;
}

/**
 * Keys an app gives a map's commands in place of its own: `"Mod+K"`,
 * alternatives apart by a space, none when empty.
 */
export type KeysFor<Shortcuts> = Readonly<Record<keyof Shortcuts, string>>;

/** The keys said on each element, a list for each who says some. */
const saidOn = new WeakMap<HTMLElement, Set<readonly string[]>>();

/** Says the keys something answers over the arrangement, beside the ones already said, each once. Returns how to take them back. */
export function sayKeys(
  root: HTMLElement,
  shortcuts: Readonly<Record<string, string>>
) {
  const said = saidOn.get(root) ?? new Set();
  saidOn.set(root, said);
  const keys = ariaKeyshortcuts(Object.values(shortcuts).join(" "))
    .split(" ")
    .filter(Boolean);
  const write = () => {
    const all = new Set([...said].flat());
    if (all.size > 0) {
      root.setAttribute("aria-keyshortcuts", [...all].join(" "));
    } else {
      root.removeAttribute("aria-keyshortcuts");
    }
  };
  said.add(keys);
  write();
  return () => {
    said.delete(keys);
    write();
  };
}

/** Whether a key is one a command had, `own`, and has no more, its keys being `now`. */
export const isFreed = (event: KeyboardEvent, own: string, now: string) =>
  matchesShortcut(event, own) && !matchesShortcut(event, now);

/**
 * Keeps a key from what is under the element hearing it, and gives it to the
 * page: a key a primitive answers by itself, once its command has another.
 */
export function passToPage(event: KeyboardEvent) {
  event.stopPropagation();
  const page = (event.currentTarget as Node).ownerDocument;
  if (
    !(
      event.defaultPrevented ||
      page?.dispatchEvent(new KeyboardEvent(event.type, event))
    )
  ) {
    event.preventDefault();
  }
}

/**
 * Calls `then` when a view adds, moves or takes away a track's row, before the
 * screen is painted: what a binding draws in the rows, it draws in the new
 * ones. Returns how to stop.
 */
export function watchRows(root: HTMLElement, then: () => void) {
  const observer = new MutationObserver(then);
  const rows = root.querySelector("[data-track]")?.parentElement?.parentElement;
  if (rows) {
    observer.observe(rows, { childList: true });
  }
  return () => observer.disconnect();
}

/** How long a finger is held still before it opens a menu, in ms. */
export const HOLD_MS = 500;
/** How far a finger may wander and still be held still, in px. */
const HOLD_SLOP = 8;

/**
 * A finger held still on the arrangement for `HOLD_MS` opens what a
 * right-click there opens, the same in every view: a touch screen has no
 * other way to the menus. A move, a lift, or the browser's own menu first
 * leaves it. Returns how to stop.
 */
export function bindHeldPress(root: HTMLElement) {
  let held:
    | {
        target: Element;
        timer: ReturnType<typeof setTimeout>;
        x: number;
        y: number;
      }
    | undefined;
  const leave = () => {
    if (held) {
      clearTimeout(held.timer);
      held = undefined;
    }
  };
  const down = (event: PointerEvent) => {
    leave();
    if (event.pointerType !== "touch" || !(event.target instanceof Element)) {
      return;
    }
    const { clientX, clientY, target } = event;
    held = {
      target,
      timer: setTimeout(() => {
        held = undefined;
        target.dispatchEvent(
          new MouseEvent("contextmenu", {
            bubbles: true,
            button: 2,
            cancelable: true,
            clientX,
            clientY,
          })
        );
      }, HOLD_MS),
      x: clientX,
      y: clientY,
    };
  };
  const move = (event: PointerEvent) => {
    if (
      held &&
      Math.hypot(event.clientX - held.x, event.clientY - held.y) > HOLD_SLOP
    ) {
      leave();
    }
  };
  const events = [
    ["pointerdown", down],
    ["pointermove", move],
    ["pointerup", leave],
    ["pointercancel", leave],
    ["contextmenu", leave],
  ] as const;
  for (const [name, heard] of events) {
    root.addEventListener(name, heard as EventListener, true);
  }
  return () => {
    leave();
    for (const [name, heard] of events) {
      root.removeEventListener(name, heard as EventListener, true);
    }
  };
}
