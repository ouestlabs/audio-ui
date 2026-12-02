import { describe, expect, it } from "bun:test";
import {
  createLaneController,
  type LaneHeightChangeEventDetails,
} from "./lane-controller";

type Asked = { height: number | undefined; reason: string };

function lane(options: { height?: number; refuse?: boolean } = {}) {
  const asked: Asked[] = [];
  const committed: Asked[] = [];
  const controller = createLaneController({
    height: options.height ?? 56,
    largeStep: 32,
    max: 240,
    measure: () => 56,
    min: 32,
    onHeightChange: (
      height: number | undefined,
      details: LaneHeightChangeEventDetails
    ) => {
      asked.push({ height, reason: details.reason });
      return options.refuse ? false : undefined;
    },
    onHeightCommitted: (height, details) => {
      committed.push({ height, reason: details.reason });
    },
    step: 8,
  });
  return { asked, committed, controller };
}

const key = (name: string) => new KeyboardEvent("keydown", { key: name });

describe("a velocity lane's height", () => {
  it("grows with Up and shrinks with Down, a step at a time", () => {
    const { asked, committed, controller } = lane();
    expect(controller.keyDown(key("ArrowUp"))).toBe(true);
    expect(controller.keyDown(key("ArrowDown"))).toBe(true);
    expect(asked).toStrictEqual([
      { height: 64, reason: "keyboard" },
      { height: 48, reason: "keyboard" },
    ]);
    expect(committed.map((each) => each.height)).toStrictEqual([64, 48]);
  });

  it("moves by a large step with the Page keys and goes to the limits with Home and End", () => {
    const { asked, controller } = lane();
    controller.keyDown(key("PageUp"));
    controller.keyDown(key("PageDown"));
    controller.keyDown(key("Home"));
    controller.keyDown(key("End"));
    expect(asked.map((each) => each.height)).toStrictEqual([88, 32, 32, 240]);
  });

  it("keeps within its bounds, and asks for nothing it already is", () => {
    const { asked, controller } = lane({ height: 240 });
    controller.keyDown(key("ArrowUp"));
    expect(asked).toStrictEqual([]);
    controller.typeAt(900, new Event("change"));
    expect(asked).toStrictEqual([]);
    controller.typeAt(100, new Event("change"));
    expect(asked).toStrictEqual([{ height: 100, reason: "input-change" }]);
  });

  it("leaves the keys it does not use to the page", () => {
    const { asked, controller } = lane();
    expect(controller.keyDown(key("a"))).toBe(false);
    expect(asked).toStrictEqual([]);
  });

  it("commits nothing a change refused", () => {
    const { committed, controller } = lane({ refuse: true });
    controller.keyDown(key("ArrowUp"));
    expect(committed).toStrictEqual([]);
  });

  it("gives its height up on a double click", () => {
    const { asked, committed, controller } = lane();
    controller.reset(new MouseEvent("dblclick"));
    expect(asked).toStrictEqual([
      { height: undefined, reason: "double-click" },
    ]);
    expect(committed).toStrictEqual([
      { height: undefined, reason: "double-click" },
    ]);
  });

  it("makes a lane taller by dragging its edge up, and commits where it ended", async () => {
    const { asked, committed, controller } = lane();
    const handle = document.createElement("div");
    document.body.append(handle);
    const pointer = (type: string, clientY: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientY });
      Object.defineProperties(event, {
        isPrimary: { value: true },
        pointerId: { value: 1 },
      });
      return event as PointerEvent;
    };
    controller.press(pointer("pointerdown", 100), handle);
    expect(controller.getSnapshot().resizing).toBe(true);
    handle.dispatchEvent(pointer("pointermove", 80));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    handle.dispatchEvent(pointer("pointerup", 80));
    handle.remove();
    expect(controller.getSnapshot().resizing).toBe(false);
    expect(asked.at(-1)).toStrictEqual({ height: 76, reason: "drag" });
    expect(committed.at(-1)).toStrictEqual({ height: 76, reason: "drag" });
  });
});
