import { afterEach, describe, expect, it, jest } from "bun:test";
import { bindHeldPress, HOLD_MS, nameField, nameKey } from "./gestures";

describe("the marker name field", () => {
  it("keeps on Enter and gives up on Escape", () => {
    expect(nameKey("Enter")).toBe("keep");
    expect(nameKey("Escape")).toBe("cancel");
    expect(nameKey("a")).toBeUndefined();
  });

  it("calls done once, with the name or none", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const told: (string | undefined)[] = [];
    const input = nameField(host, "Verse", (name) => told.push(name));
    expect(input.value).toBe("Verse");
    input.value = "Refrain";
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    input.dispatchEvent(new Event("blur"));
    expect(told).toStrictEqual(["Refrain"]);
    host.remove();
  });
});

describe("a finger held still", () => {
  afterEach(() => jest.useRealTimers());
  const pointer = (type: string, x: number, pointerType = "touch") =>
    new PointerEvent(type, {
      bubbles: true,
      clientX: x,
      clientY: 10,
      pointerType,
    });

  it("opens what a right-click opens, unless it moves, lifts, or is a mouse", () => {
    jest.useFakeTimers();
    const root = document.createElement("div");
    const lane = document.createElement("div");
    root.appendChild(lane);
    document.body.appendChild(root);
    const menus: { x: number; button: number }[] = [];
    lane.addEventListener("contextmenu", (event) =>
      menus.push({ button: event.button, x: event.clientX })
    );
    const stop = bindHeldPress(root);
    lane.dispatchEvent(pointer("pointerdown", 40));
    jest.advanceTimersByTime(HOLD_MS);
    expect(menus).toEqual([{ button: 2, x: 40 }]);
    lane.dispatchEvent(pointer("pointerdown", 40));
    lane.dispatchEvent(pointer("pointermove", 60));
    lane.dispatchEvent(pointer("pointerdown", 40));
    lane.dispatchEvent(pointer("pointerup", 40));
    lane.dispatchEvent(pointer("pointerdown", 40, "mouse"));
    jest.advanceTimersByTime(HOLD_MS);
    expect(menus).toHaveLength(1);
    stop();
    root.remove();
  });
});
