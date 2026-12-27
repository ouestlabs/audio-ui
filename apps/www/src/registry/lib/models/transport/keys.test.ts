import { afterEach, describe, expect, it } from "bun:test";
import { createTransport } from ".";
import { bindPageKeys, bindTransportKeys } from "./keys";

const press = (
  target: EventTarget,
  key: string,
  init: KeyboardEventInit = {}
) => {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
};

describe("the page's keys", () => {
  const stops: (() => void)[] = [];
  afterEach(() => {
    for (const stop of stops.splice(0)) {
      stop();
    }
    document.body.replaceChildren();
  });
  const bind = () => {
    const root = document.createElement("div");
    document.body.appendChild(root);
    const ran: string[] = [];
    stops.push(
      bindPageKeys(root, {
        Home: () => ran.push("start"),
        L: () => ran.push("loop"),
        Space: () => ran.push("play"),
      })
    );
    return { ran, root };
  };

  it("answers anywhere in the page, says its keys, and does a key held once", () => {
    const { ran, root } = bind();
    const played = press(document.body, " ");
    expect(played.defaultPrevented).toBe(true);
    press(document.body, " ", { repeat: true });
    press(document.body, "l");
    press(document.body, "Home");
    press(document.body, "x");
    expect(ran).toStrictEqual(["play", "loop", "start"]);
    expect(root.getAttribute("aria-keyshortcuts")).toBe("Home L Space");
  });

  it("leaves its keys to a field, and Home to a control of a value", () => {
    const { ran, root } = bind();
    const field = document.createElement("input");
    const range = document.createElement("input");
    range.type = "range";
    root.appendChild(field);
    root.appendChild(range);
    press(field, " ");
    press(field, "l");
    press(range, "Home");
    press(range, " ");
    expect(ran).toStrictEqual(["play"]);
  });

  it("answers none behind an open modal dialog, and its own within one", () => {
    const { ran, root } = bind();
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(dialog);
    expect(press(dialog, "l").defaultPrevented).toBe(false);
    press(dialog, " ");
    press(dialog, "Home");
    expect(ran).toStrictEqual([]);
    // Closing, it keeps none.
    dialog.toggleAttribute("inert", true);
    press(dialog, "l");
    expect(ran).toStrictEqual(["loop"]);
    // What is in it answers there.
    dialog.toggleAttribute("inert", false);
    dialog.appendChild(root);
    press(dialog, "Home");
    expect(ran).toStrictEqual(["loop", "start"]);
  });

  it("leaves Space to a button the keys came to, a menu, and what answered it first", () => {
    const { ran, root } = bind();
    const button = document.createElement("button");
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    const item = document.createElement("div");
    item.setAttribute("role", "menuitem");
    menu.appendChild(item);
    root.appendChild(button);
    root.appendChild(menu);
    press(document, "Tab");
    button.focus();
    press(button, " ");
    press(item, " ");
    button.addEventListener("keydown", (event) => event.preventDefault(), {
      once: true,
    });
    press(button, "l");
    expect(ran).toStrictEqual([]);
  });

  it("takes Space from a button the pointer pressed, and its release presses nothing", () => {
    const { ran, root } = bind();
    const button = document.createElement("button");
    root.appendChild(button);
    document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    button.focus();
    press(button, " ");
    const release = new KeyboardEvent("keyup", {
      bubbles: true,
      cancelable: true,
      key: " ",
    });
    button.dispatchEvent(release);
    expect(ran).toStrictEqual(["play"]);
    expect(release.defaultPrevented).toBe(true);
  });

  it("takes Space from a tab the pointer picked, and leaves it to one the keys came to", () => {
    const { ran, root } = bind();
    const tabs = document.createElement("div");
    tabs.setAttribute("role", "tablist");
    const [clip, mixer] = ["Clip", "Mixer"].map((name) => {
      const tab = document.createElement("button");
      tab.setAttribute("role", "tab");
      tab.textContent = name;
      tabs.appendChild(tab);
      return tab;
    }) as [HTMLButtonElement, HTMLButtonElement];
    root.appendChild(tabs);
    document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    clip.focus();
    press(clip, " ");
    expect(ran).toStrictEqual(["play"]);
    press(clip, "ArrowRight");
    mixer.focus();
    press(mixer, " ");
    expect(ran).toStrictEqual(["play"]);
  });

  it("keeps a Space taken until its own release, whatever key comes while it is held", () => {
    const { ran, root } = bind();
    const button = document.createElement("button");
    root.appendChild(button);
    document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    button.focus();
    press(button, " ");
    press(button, "l");
    const release = new KeyboardEvent("keyup", {
      bubbles: true,
      cancelable: true,
      key: " ",
    });
    button.dispatchEvent(release);
    expect(ran).toStrictEqual(["play", "loop"]);
    expect(release.defaultPrevented).toBe(true);
  });
});

describe("the transport's keys", () => {
  it("TRN-002 and TRN-003: Space stops at the start marker, Shift+Space plays on from the stop, Home puts the marker at the start", () => {
    let now = 0;
    const transport = createTransport({ clock: () => now, returns: true });
    const root = document.createElement("div");
    document.body.appendChild(root);
    const stop = bindTransportKeys(root, {
      meter: { length: () => 64 },
      transport,
    });
    transport.seek(4);
    press(document.body, " ");
    now += 1;
    press(document.body, " ");
    expect(transport.beat()).toBe(4);
    press(document.body, " ", { shiftKey: true });
    expect(transport.beat()).toBe(6);
    press(document.body, "Home");
    now += 1;
    press(document.body, " ");
    expect(transport.beat()).toBe(0);
    stop();
    root.remove();
  });
});
