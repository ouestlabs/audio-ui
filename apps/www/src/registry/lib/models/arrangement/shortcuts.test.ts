import { afterEach, describe, expect, it } from "bun:test";
import type { Markers } from "../markers";
import type { Transport } from "../transport";
import type { View } from "../view";
import { sayKeys } from "./gestures";
import { bindLocators } from "./locators";
import { arrangementShortcuts } from "./shortcuts";
import { bindTransportKeys } from "./transport-keys";
import { bindViewKeys } from "./view-keys";

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) {
    stop();
  }
  document.body.replaceChildren();
});

/** An arrangement's frame and what is under it, which answers a key by itself as a primitive does. */
function frame() {
  const root = document.createElement("div");
  const inner = document.createElement("div");
  root.appendChild(inner);
  document.body.appendChild(root);
  const heard: string[] = [];
  inner.addEventListener("keydown", (event) => heard.push(event.key));
  return { heard, inner, root };
}

const press = (
  target: EventTarget,
  key: string,
  init: KeyboardEventInit = {}
) =>
  target.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key,
      ...init,
    })
  );

const saidBy = (root: Element) => root.getAttribute("aria-keyshortcuts");

describe("the keys said on an element", () => {
  it("are taken back with what answered them, the others staying", () => {
    const { root } = frame();
    const first = sayKeys(root, { a: "A", shared: "S" });
    const second = sayKeys(root, { b: "B", none: "", shared: "S" });
    expect(saidBy(root)).toBe("A S B");
    first();
    expect(saidBy(root)).toBe("B S");
    second();
    expect(saidBy(root)).toBeNull();
  });
});

describe("an arrangement given other keys", () => {
  const views = () => {
    const ran: string[] = [];
    const view = {
      zoomBack: () => ran.push("back"),
      zoomToSelection: () => ran.push("selection"),
    } as unknown as View;
    return { ran, view };
  };

  it("answers the new key and leaves the old one", () => {
    const { inner, root } = frame();
    const { ran, view } = views();
    stops.push(
      bindViewKeys(root, view, {
        ...arrangementShortcuts,
        view: { back: "X", selection: "W" },
      })
    );
    press(inner, "w");
    press(inner, "z");
    press(inner, "x");
    expect(ran).toStrictEqual(["selection", "back"]);
    expect(saidBy(root)).toBe("X W");
  });

  it("keeps the old key from a primitive that answers it, and gives it to the page", () => {
    const { heard, inner, root } = frame();
    const { view } = views();
    const ran: string[] = [];
    stops.push(
      bindViewKeys(root, view, { view: { back: "X", selection: "W" } }),
      bindTransportKeys(
        root,
        {
          meter: { length: () => 16 },
          transport: {
            metronome: () => ran.push("metronome"),
          } as unknown as Transport,
        },
        { transport: { ...arrangementShortcuts.transport, metronome: "Z" } }
      )
    );
    const left = press(inner, "z");
    expect(heard).toStrictEqual([]);
    expect(ran).toStrictEqual(["metronome"]);
    // Taken by the page, so the browser does nothing of its own with it.
    expect(left).toBe(false);
    press(inner, "k");
    expect(heard).toStrictEqual(["k"]);
  });

  it("answers nothing for a command with no keys", () => {
    const { inner, root } = frame();
    const ran: string[] = [];
    const markers = {
      add: () => ran.push("add"),
      get: () => [],
      goNext: () => ran.push("next"),
    } as unknown as Markers;
    stops.push(
      bindLocators(root, markers, { beat: () => 0 } as unknown as Transport, {
        locators: { mark: "", next: "Mod+Shift+M N", previous: "" },
      })
    );
    press(inner, "m");
    press(inner, "n");
    expect(ran).toStrictEqual(["next"]);
  });

  it("leaves Space to a button reached by the keys, whatever Space does", () => {
    const { root } = frame();
    const ran: string[] = [];
    const button = document.createElement("button");
    root.appendChild(button);
    stops.push(
      bindTransportKeys(
        root,
        {
          meter: { length: () => 16 },
          transport: {
            metronome: () => ran.push("metronome"),
            play: () => ran.push("play"),
            state: () => ({ counting: false, playing: false }),
          } as unknown as Transport,
        },
        {
          transport: {
            ...arrangementShortcuts.transport,
            metronome: "Space",
            play: "P",
          },
        }
      )
    );
    button.focus();
    press(button, " ");
    press(button, "p");
    press(document.body, " ");
    expect(ran).toStrictEqual(["play", "metronome"]);
  });
});
