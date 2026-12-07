import { matchesShortcut } from "@ui-sdk/core";
import type { TransportShortcuts } from "@/components/audio-ui/transport/core";
import { sayKeys } from "@/models/arrangement/gestures";
import type { Meter } from "@/models/meter";
import type { Recording } from "@/models/recording";
import type { Transport } from "@/models/transport";

/** The transport's keys over the whole page: one name for what answers them, what says them and the bar's hints. */
export const transportShortcuts = {
  automationArm: "Shift+A",
  countIn: "Shift+N",
  end: "End",
  loop: "L",
  metronome: "N",
  play: "Space",
  record: "F9",
  start: "Home",
} as const;

/** The keys of the bar's switches, said in their hints. */
export const transportSwitchKeys: TransportShortcuts = {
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

/**
 * The transport's keys anywhere in the page `root` is in, as a desk of sound
 * answers them: Space plays and pauses, Home goes to the start and End to the
 * arrangement's end, F9 records and stops (with a `recording`), L switches the
 * loop, N the metronome, Shift+N the count-in and Shift+A the automation arm;
 * Space stops a count-in as it
 * stops a play. A field keeps every key and a control of a value
 * its Home and End; a button keeps Space when the keys brought the focus to it,
 * not when a pointer pressed it, and a menu, a list or a dialog keep it always.
 * What a part of the arrangement answers first stays its own. `root` says the
 * keys. Returns how to stop.
 */
export function bindTransportKeys(
  root: HTMLElement,
  {
    meter,
    recording,
    transport,
  }: {
    meter: Pick<Meter, "length">;
    recording?: Pick<Recording, "record">;
    transport: Transport;
  }
) {
  const { record, ...always } = transportShortcuts;
  sayKeys(root, recording ? transportShortcuts : always);
  const page = root.ownerDocument;
  const origin = { reason: "keyboard", source: "keyboard" } as const;
  /** The last the person used, the pointer or the keys, and the element it brought the focus to. */
  let lastInput: "keys" | "pointer" = "keys";
  let byPointer: EventTarget | null = null;
  /** Whether the transport took the Space now held, so its release presses nothing. */
  let tookSpace = false;
  const pointed = () => {
    lastInput = "pointer";
  };
  const typed = () => {
    lastInput = "keys";
  };
  const focused = (event: FocusEvent) => {
    byPointer = lastInput === "pointer" ? event.target : null;
  };
  /** Whether the element the keys are on answers Space itself. */
  const keepsSpace = (target: EventTarget | null) => {
    const control =
      target instanceof Element ? target.closest(PRESSED_BY_SPACE) : null;
    return (
      control !== null &&
      (control.closest(PICKS_WITH_SPACE) !== null || target !== byPointer)
    );
  };
  const keepsEnds = (target: EventTarget | null) =>
    target instanceof Element && target.closest(VALUED) !== null;
  /** What each key does, and where the element the keys are on keeps it. */
  const actions: {
    keeps?: (target: EventTarget | null) => boolean;
    keys: string;
    run: () => unknown;
  }[] = [
    {
      keeps: keepsSpace,
      keys: transportShortcuts.play,
      run: () => {
        const { counting, playing } = transport.state();
        return playing || counting
          ? transport.stop(origin)
          : transport.play(origin);
      },
    },
    {
      keeps: keepsEnds,
      keys: transportShortcuts.start,
      run: () => transport.seek(0, origin),
    },
    {
      keeps: keepsEnds,
      keys: transportShortcuts.end,
      run: () => transport.seek(meter.length(), origin),
    },
    ...(recording
      ? [{ keys: record, run: () => recording.record(origin) }]
      : []),
    {
      keys: transportShortcuts.loop,
      run: () => {
        const { loop } = transport.state();
        return transport.loop(loop.on ? false : loop.start, loop.end, origin);
      },
    },
    {
      keys: transportShortcuts.metronome,
      run: () => transport.metronome(undefined, origin),
    },
    {
      keys: transportShortcuts.countIn,
      run: () => transport.countIn(undefined, origin),
    },
    {
      keys: transportShortcuts.automationArm,
      run: () => transport.automationArm(undefined, origin),
    },
  ];
  const down = (event: KeyboardEvent) => {
    if (event.defaultPrevented || inField(event.target)) {
      return;
    }
    const action = actions.find(({ keys }) => matchesShortcut(event, keys));
    if (!action || action.keeps?.(event.target)) {
      return;
    }
    event.preventDefault();
    tookSpace = action.keys === transportShortcuts.play;
    // A key held down does it once.
    if (!event.repeat) {
      action.run();
    }
  };
  // A button pressed by Space is pressed as the key comes up: the key the transport took presses nothing.
  const up = (event: KeyboardEvent) => {
    if (tookSpace && event.key === " ") {
      tookSpace = false;
      event.preventDefault();
    }
  };
  page.addEventListener("pointerdown", pointed, true);
  page.addEventListener("keydown", typed, true);
  page.addEventListener("focusin", focused);
  page.addEventListener("keydown", down);
  page.addEventListener("keyup", up);
  return () => {
    page.removeEventListener("pointerdown", pointed, true);
    page.removeEventListener("keydown", typed, true);
    page.removeEventListener("focusin", focused);
    page.removeEventListener("keydown", down);
    page.removeEventListener("keyup", up);
  };
}
