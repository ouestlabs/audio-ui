import { ariaKeyshortcuts, matchesShortcut } from "@ui-sdk/core";
import type { Meter } from "../meter";
import type { ChangeOrigin } from "../parameter";
import type { Transport } from ".";

/**
 * Keys an app gives a map's commands in place of its own: `"Mod+K"`,
 * alternatives apart by a space, none when empty.
 */
export type KeysFor<Shortcuts> = Readonly<Record<keyof Shortcuts, string>>;

/** The keys said on each element, a list for each who says some. */
const saidOn = new WeakMap<HTMLElement, Set<readonly string[]>>();

/** Says the keys something answers over `root`, beside the ones already said, each once. Returns how to take them back. */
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

/** The transport's keys over the whole page: one name for what answers them, what says them and the bar's hints. */
export const transportShortcuts = {
  automationArm: "Shift+A",
  countIn: "Shift+N",
  end: "End",
  loop: "L",
  metronome: "N",
  play: "Space",
  record: "F9",
  resume: "Shift+Space",
  start: "Home",
} as const;

/** The keys of the bar's switches, said in their hints. */
export const transportSwitchKeys = {
  "automation-arm": transportShortcuts.automationArm,
  "count-in": transportShortcuts.countIn,
  loop: transportShortcuts.loop,
  metronome: transportShortcuts.metronome,
  record: transportShortcuts.record,
};

/** Controls Space presses or picks with: they keep it when the keys brought the focus there. */
const PRESSED_BY_SPACE =
  'button, summary, a[href], input[type="checkbox"], input[type="radio"], input[type="button"], [role="button"], [role="checkbox"], [role="switch"], [role="radio"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"]';
/** Where Space picks among items or answers a dialog: they keep it however the focus came. */
const PICKS_WITH_SPACE =
  '[role="menu"], [role="listbox"], [role="tablist"], [role="radiogroup"], [role="dialog"]';
/** Controls of a value, which go to their ends with Home and End. */
const VALUED = 'input[type="range"], [role="slider"], [role="spinbutton"]';

/** Whether a key is for a field, which keeps its own keys. */
const inField = (target: EventTarget | null) =>
  target instanceof HTMLInputElement
    ? !["checkbox", "radio", "range", "button"].includes(target.type)
    : target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);

/** What is answered before the rest of the page, while it is open: one that closes is inert. */
const MODAL = '[aria-modal="true"]:not([inert])';

/** Whether a key is for a modal dialog open in front of `root`, or of the page: what is behind it answers none. */
export function behindModal({ target }: KeyboardEvent, root?: Element) {
  const modal = target instanceof Element ? target.closest(MODAL) : null;
  return modal !== null && !modal.contains(root ?? null);
}

/** The keys a control of a value keeps, to go to its ends. */
const ENDS = new Set(["Home", "End"]);

/**
 * Keys answered anywhere in the page `root` is in, as a desk of sound answers
 * them: what each of `actions` does, by its shortcut (`Space`, `Home`, `L`).
 * A field keeps every key and a control of a value its Home and End; a button
 * keeps Space when the keys brought the focus to it, not when a pointer
 * pressed it, and a menu, a list or a dialog keep it always. Behind a modal
 * dialog, none is answered. What a part of the page answers first stays its
 * own, and a key held down does it once.
 * `root` says the keys. Returns how to stop.
 */
export function bindPageKeys(
  root: HTMLElement,
  actions: Readonly<Record<string, () => unknown>>
) {
  const unsay = sayKeys(
    root,
    Object.fromEntries(Object.keys(actions).map((keys) => [keys, keys]))
  );
  const page = root.ownerDocument;
  /** The last the person used, the pointer or the keys, and the element it brought the focus to. */
  let lastInput: "keys" | "pointer" = "keys";
  let byPointer: EventTarget | null = null;
  /** A Space the page took is taken until its own release, which then presses nothing; any other key leaves it so. */
  let space: "free" | "taken" = "free";
  const pointed = () => {
    lastInput = "pointer";
  };
  const typed = () => {
    lastInput = "keys";
  };
  const focused = (event: FocusEvent) => {
    byPointer = lastInput === "pointer" ? event.target : null;
  };
  /** Whether the element the keys are on answers the one pressed itself. */
  const keeps = ({ key, target }: KeyboardEvent) => {
    if (!(target instanceof Element)) {
      return false;
    }
    if (key === " ") {
      const control = target.closest(PRESSED_BY_SPACE);
      return (
        control !== null &&
        (control.closest(PICKS_WITH_SPACE) !== null || target !== byPointer)
      );
    }
    return ENDS.has(key) && target.closest(VALUED) !== null;
  };
  const down = (event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      inField(event.target) ||
      behindModal(event, root)
    ) {
      return;
    }
    const keys = Object.keys(actions).find((each) =>
      matchesShortcut(event, each)
    );
    if (keys === undefined || keeps(event)) {
      return;
    }
    event.preventDefault();
    if (event.key === " ") {
      space = "taken";
    }
    if (!event.repeat) {
      actions[keys]?.();
    }
  };
  // A button pressed by Space is pressed as the key comes up: a Space taken presses nothing.
  const up = (event: KeyboardEvent) => {
    if (space === "taken" && event.key === " ") {
      space = "free";
      event.preventDefault();
    }
  };
  page.addEventListener("pointerdown", pointed, true);
  page.addEventListener("keydown", typed, true);
  page.addEventListener("focusin", focused);
  page.addEventListener("keydown", down);
  page.addEventListener("keyup", up);
  return () => {
    unsay();
    page.removeEventListener("pointerdown", pointed, true);
    page.removeEventListener("keydown", typed, true);
    page.removeEventListener("focusin", focused);
    page.removeEventListener("keydown", down);
    page.removeEventListener("keyup", up);
  };
}

/**
 * The transport's keys anywhere in the page `root` is in, through
 * `bindPageKeys`: Space plays and stops, Shift+Space plays on from where it
 * stopped, Home goes to the start, the start marker with it, and End to the
 * arrangement's end, F9 records and stops (with a `recording`), L
 * switches the loop, N the metronome, Shift+N the count-in and Shift+A the
 * automation arm; Space stops a count-in as it stops a play.
 * `shortcuts.transport` gives them other keys. Returns how to stop.
 */
export function bindTransportKeys(
  root: HTMLElement,
  {
    meter,
    recording,
    transport,
  }: {
    meter: Pick<Meter, "length">;
    /** What F9 starts and stops, such as a `Recording`. */
    recording?: { record: (origin: ChangeOrigin) => unknown };
    transport: Transport;
  },
  {
    transport: shortcuts = transportShortcuts,
  }: {
    transport?: KeysFor<typeof transportShortcuts>;
  } = {}
) {
  const origin = { reason: "keyboard", source: "keyboard" } as const;
  return bindPageKeys(root, {
    [shortcuts.play]: () => {
      const { counting, playing } = transport.state();
      return playing || counting
        ? transport.stop(origin)
        : transport.play(origin);
    },
    [shortcuts.resume]: () => {
      const { counting, playing } = transport.state();
      return playing || counting
        ? transport.stop(origin)
        : transport.play(origin, { resume: true });
    },
    [shortcuts.start]: () => {
      transport.mark(0, origin);
      return transport.state().playing ? transport.seek(0, origin) : undefined;
    },
    [shortcuts.end]: () => transport.seek(meter.length(), origin),
    ...(recording
      ? { [shortcuts.record]: () => recording.record(origin) }
      : {}),
    [shortcuts.loop]: () => {
      const { loop } = transport.state();
      return transport.loop(loop.on ? false : loop.start, loop.end, origin);
    },
    [shortcuts.metronome]: () => transport.metronome(undefined, origin),
    [shortcuts.countIn]: () => transport.countIn(undefined, origin),
    [shortcuts.automationArm]: () => transport.automationArm(undefined, origin),
  });
}
