import { bindDrag, matchesShortcut } from "@ui-sdk/core";
import { bypassesGrid } from "@/registry/primitives/grid";
import {
  type Automation,
  type AutomationLane,
  numberAtPosition,
  positionOfNumber,
} from "../automation";
import { nudgedNumber } from "./automation-gestures";

/** The keys of a lane's value: the arrows move it a share of its travel, Shift a tenth of that, Page Up and Page Down ten times as far. */
export const automationValueShortcuts = {
  value: "ArrowUp ArrowDown Shift+ArrowUp Shift+ArrowDown PageUp PageDown",
} as const;

const ROW = "[data-automation-of]";
const DRAWN = "[data-automation-lane]";
const VALUE = "[data-automation-value]";
const REENABLE = "[data-automation-reenable]";
const MOVES = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp"]);
/** A drag this far up, in px, takes a value through its whole travel; ten times as far with `mod` held. */
const TRAVEL = 200;
const FINE = 0.1;
/** A press goes no further than this before it moves the value, in px. */
const SLOP = 2;

/**
 * The value in each automation lane's header as a control: dragged up and
 * down, or moved with the arrows, it plays a value by hand
 * (`automation.touch`), which writes while the automation does, and lets it go
 * once the pointer or the key is let go (`release`). A lane's
 * `[data-automation-reenable]` button gives its line back (`reenable`).
 * Returns how to stop.
 */
export function bindAutomationControls(
  root: HTMLElement,
  automation: Automation,
  position: () => number
) {
  const laneOf = (target: Element | null | undefined) =>
    automation.laneOf(
      target
        ?.closest(ROW)
        ?.querySelector(DRAWN)
        ?.getAttribute("data-automation-lane") ?? ""
    );
  /** What a lane plays now: the value played by hand, else its line's where the transport is. */
  const playing = (lane: AutomationLane) =>
    automation.held(lane.id) ?? automation.valueAt(lane.id, position());
  /** The lane whose value has the keys, and whether a key moved it. */
  let keyed: AutomationLane | undefined;
  /** Ends each drag going on, one a pointer. */
  const drags = new Set<() => void>();

  const press = (event: PointerEvent) => {
    const value = (event.target as Element | null)?.closest<HTMLElement>(VALUE);
    const lane = laneOf(value);
    if (event.button !== 0 || !(value && lane)) {
      return;
    }
    event.preventDefault();
    value.focus({
      focusVisible: false,
      preventScroll: true,
    } as FocusOptions);
    const from = positionOfNumber(lane.parameter, playing(lane));
    const origin = {
      source: event.pointerType === "touch" ? "touch" : "mouse",
    };
    let moved = false;
    const drop = () => {
      drags.delete(end);
      if (moved) {
        automation.release(lane.id, origin);
      }
    };
    const unbind = bindDrag(root, event, {
      onEnd: drop,
      onMove: ({ event: now }) => {
        moved = true;
        const up =
          ((event.clientY - now.clientY) * (bypassesGrid(now) ? FINE : 1)) /
          TRAVEL;
        automation.touch(
          lane.id,
          numberAtPosition(lane.parameter, Math.min(1, Math.max(0, from + up))),
          origin
        );
      },
      threshold: SLOP,
    });
    const end = () => {
      unbind();
      drop();
    };
    drags.add(end);
  };

  const keyDown = (event: KeyboardEvent) => {
    const lane = laneOf((event.target as Element | null)?.closest(VALUE));
    if (!(lane && matchesShortcut(event, automationValueShortcuts.value))) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    keyed = lane;
    automation.touch(
      lane.id,
      nudgedNumber(lane.parameter, playing(lane), event),
      { source: "keyboard" }
    );
  };
  /** A key let go, or the keys gone elsewhere: the value is let go. */
  const letGo = () => {
    if (keyed) {
      automation.release(keyed.id, { source: "keyboard" });
      keyed = undefined;
    }
  };
  const keyUp = (event: KeyboardEvent) => {
    if (MOVES.has(event.key)) {
      letGo();
    }
  };

  const click = (event: MouseEvent) => {
    const button = (event.target as Element | null)?.closest(REENABLE);
    const lane = laneOf(button);
    if (!(button && lane)) {
      return;
    }
    automation.reenable(lane.id, {
      source: event.detail === 0 ? "keyboard" : "mouse",
    });
    // The button goes with what it gave back: the keys go to the value.
    button
      .closest(ROW)
      ?.querySelector<HTMLElement>(VALUE)
      ?.focus({ preventScroll: true });
  };

  root.addEventListener("pointerdown", press);
  root.addEventListener("keydown", keyDown, true);
  root.addEventListener("keyup", keyUp, true);
  root.addEventListener("focusout", letGo);
  root.addEventListener("click", click);
  return () => {
    letGo();
    for (const end of [...drags]) {
      end();
    }
    root.removeEventListener("pointerdown", press);
    root.removeEventListener("keydown", keyDown, true);
    root.removeEventListener("keyup", keyUp, true);
    root.removeEventListener("focusout", letGo);
    root.removeEventListener("click", click);
  };
}
