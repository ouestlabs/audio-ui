import { afterEach, describe, expect, it } from "bun:test";
import { createParameter } from "@/models/parameter";
import { createTrigger, type TriggerEvent } from "@/models/trigger";
import {
  bindComputerKeys,
  computerKeyOf,
  pitchOfComputerKey,
} from "@/models/trigger/computer-keys";

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) {
    stop();
  }
  document.body.replaceChildren();
});

function played() {
  const root = document.createElement("div");
  document.body.append(root);
  const trigger = createTrigger({
    id: "keys",
    kind: "notes",
    label: "Keys",
    max: 84,
    min: 36,
  });
  const octave = createParameter({
    default: 4,
    id: "octave",
    label: "Octave",
    max: 5,
    min: 2,
    step: 1,
  });
  const velocity = createParameter({
    default: 100,
    id: "velocity",
    label: "Velocity",
    max: 127,
    min: 1,
    step: 1,
  });
  const events: TriggerEvent[] = [];
  stops.push(
    trigger.onNote((event) => events.push(event)),
    bindComputerKeys(root, { octave, trigger, velocity })
  );
  const held = () => trigger.held().map((each) => each.target);
  return { events, held, octave, root, trigger, velocity };
}

const key = (
  type: "keydown" | "keyup",
  code: string,
  init: KeyboardEventInit = {},
  on: EventTarget = document.body
) => {
  const event = new KeyboardEvent(type, {
    bubbles: true,
    cancelable: true,
    code,
    ...init,
  });
  on.dispatchEvent(event);
  return event;
};

describe("the computer's keys as a keyboard", () => {
  it("names the key of a pitch and the pitch of a key, from the octave's C", () => {
    expect(pitchOfComputerKey("KeyA", 4)).toBe(60);
    expect(pitchOfComputerKey("KeyK", 4)).toBe(72);
    expect(pitchOfComputerKey("KeyW", 2)).toBe(37);
    expect(pitchOfComputerKey("KeyQ", 4)).toBeUndefined();
    expect(computerKeyOf(61, 4)).toBe("KeyW");
    expect(computerKeyOf(59, 4)).toBeUndefined();
  });

  it("plays an octave from the row from A, the black keys on the row above", () => {
    const { events, held } = played();
    key("keydown", "KeyA");
    key("keydown", "KeyW");
    expect(held()).toStrictEqual([60, 61]);
    key("keyup", "KeyA");
    expect(held()).toStrictEqual([61]);
    expect(events[0]).toMatchObject({
      source: "keyboard",
      target: 60,
      type: "on",
    });
  });

  it("reads a key by its place, so an AZERTY keyboard plays the same notes", () => {
    const { held } = played();
    // The key an AZERTY keyboard writes Q on is where a QWERTY one has A.
    key("keydown", "KeyA", { key: "q" });
    expect(held()).toStrictEqual([60]);
  });

  it("moves the octave with Z and X, a key held letting go of the note it struck", () => {
    const { held, octave } = played();
    key("keydown", "KeyA");
    key("keydown", "KeyX");
    expect(octave.get()).toBe(5);
    key("keyup", "KeyA");
    expect(held()).toStrictEqual([]);
    key("keydown", "KeyA");
    expect(held()).toStrictEqual([72]);
    key("keyup", "KeyA");
    key("keydown", "KeyZ");
    key("keydown", "KeyZ");
    expect(octave.get()).toBe(3);
  });

  it("moves the velocity with C and V, and plays at it", () => {
    const { trigger, velocity } = played();
    key("keydown", "KeyC");
    expect(velocity.get()).toBe(80);
    key("keydown", "KeyA");
    expect(trigger.held()[0]?.velocity).toBeCloseTo(80 / 127);
    key("keydown", "KeyV");
    key("keydown", "KeyV");
    expect(velocity.get()).toBe(120);
  });

  it("strikes a key held once, its repeats taken from the page", () => {
    const { events } = played();
    key("keydown", "KeyA");
    const repeat = key("keydown", "KeyA", { repeat: true });
    expect(events).toHaveLength(1);
    expect(repeat.defaultPrevented).toBe(true);
  });

  it("leaves a field, a menu, a key with Cmd and a key a part took its own", () => {
    const { held, root } = played();
    const field = document.createElement("input");
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    const item = document.createElement("button");
    menu.append(item);
    root.append(field, menu);
    key("keydown", "KeyA", {}, field);
    key("keydown", "KeyS", {}, item);
    key("keydown", "KeyD", { metaKey: true });
    const taken = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      code: "KeyF",
    });
    taken.preventDefault();
    document.body.dispatchEvent(taken);
    expect(held()).toStrictEqual([]);
  });

  it("comes before a shortcut of the page on the same letter, which sees the key answered", () => {
    // A shortcut on D listening to the page before the keys were bound, as a theme switch does.
    let switched = false;
    const shortcut = (event: KeyboardEvent) => {
      if (event.key === "d" && !event.defaultPrevented) {
        event.preventDefault();
        switched = true;
      }
    };
    document.addEventListener("keydown", shortcut);
    stops.push(() => document.removeEventListener("keydown", shortcut));
    const { held } = played();
    key("keydown", "KeyD", { key: "d" });
    expect(held()).toStrictEqual([64]);
    expect(switched).toBe(false);
  });

  it("lets go of the keys held when the page loses the focus, and when it stops", () => {
    const { held } = played();
    key("keydown", "KeyA");
    window.dispatchEvent(new Event("blur"));
    expect(held()).toStrictEqual([]);
    key("keydown", "KeyS");
    stops.pop()?.();
    expect(held()).toStrictEqual([]);
  });

  it("plays no key the guard refuses, and its release lets go of nothing", () => {
    const { events, held, trigger } = played();
    stops.push(
      trigger.guard((target, details) => {
        if (target === 62) {
          details.cancel();
        }
      })
    );
    key("keydown", "KeyS");
    key("keyup", "KeyS");
    expect(events).toStrictEqual([]);
    key("keydown", "KeyA");
    expect(held()).toStrictEqual([60]);
  });

  it("reaches both ends of the keyboard, from octave 2 to octave 5", () => {
    const { held, octave } = played();
    octave.set(2);
    key("keydown", "KeyA");
    key("keyup", "KeyA");
    octave.set(5);
    key("keydown", "KeyK");
    expect(held()).toStrictEqual([84]);
  });
});
