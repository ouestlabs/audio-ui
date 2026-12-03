import { describe, expect, it } from "bun:test";
import type { ClipValue, FadeShape } from "./clip";
import {
  type ClipChangeEventDetails,
  type ClipCommitEventDetails,
  createClipController,
} from "./clip-controller";
import { shapeAt } from "./fade-curve";

describe("the fade curve's shape from a height", () => {
  it("is slow low, linear in the middle and fast high", () => {
    expect(shapeAt(0.05)).toBe("slow");
    expect(shapeAt(0.5)).toBe("linear");
    expect(shapeAt(0.95)).toBe("fast");
  });

  it("holds the middle between the shapes", () => {
    expect(shapeAt(0.4)).toBe("linear");
    expect(shapeAt(0.6)).toBe("linear");
    expect(shapeAt(0.7)).toBe("fast");
    expect(shapeAt(0.3)).toBe("slow");
  });
});

const faded: ClipValue = {
  fadeIn: 2,
  fadeInShape: "linear",
  fadeOut: 0,
  length: 4,
  offset: 0,
  start: 0,
};

function clip(options: { disabled?: boolean; refuse?: boolean } = {}) {
  const changes: { reason: string; shape?: FadeShape; target: string }[] = [];
  const commits: { reason: string; target: string }[] = [];
  const controller = createClipController({
    defaultValue: faded,
    disabled: options.disabled,
    duration: 8,
    grid: { offset: 0, step: 0 },
    largeStep: 1,
    minLength: 0.25,
    movable: true,
    onValueChange: (value, details: ClipChangeEventDetails) => {
      changes.push({
        reason: details.reason,
        shape: value.fadeInShape,
        target: details.target,
      });
      return options.refuse ? false : undefined;
    },
    onValueCommit: (_value, details: ClipCommitEventDetails) => {
      commits.push({ reason: details.reason, target: details.target });
    },
    step: 0.25,
    zoom: null,
  });
  return { changes, commits, controller };
}

const press = (key: string) => new KeyboardEvent("keydown", { key });

describe("the fade curve's handle", () => {
  it("steps the shape with the arrows, and says it was the keyboard", () => {
    const { changes, commits, controller } = clip();
    expect(controller.fadeCurveKeyDown("in", press("ArrowUp"))).toBe(true);
    expect(changes).toStrictEqual([
      { reason: "keyboard", shape: "fast", target: "fade-in" },
    ]);
    expect(commits).toStrictEqual([{ reason: "keyboard", target: "fade-in" }]);
  });

  it("goes slower with Down, and to the ends with Home and End", () => {
    const { changes, controller } = clip();
    controller.fadeCurveKeyDown("in", press("ArrowDown"));
    controller.fadeCurveKeyDown("in", press("End"));
    controller.fadeCurveKeyDown("in", press("Home"));
    expect(changes.map((each) => each.shape)).toStrictEqual([
      "slow",
      "fast",
      "slow",
    ]);
  });

  it("leaves the keys it does not use, and the ends it is already at", () => {
    const { changes, controller } = clip();
    expect(controller.fadeCurveKeyDown("in", press("q"))).toBe(false);
    controller.fadeCurveKeyDown("in", press("End"));
    expect(controller.fadeCurveKeyDown("in", press("ArrowUp"))).toBe(false);
    expect(changes).toHaveLength(1);
  });

  it("sets the shape of the fade it belongs to", () => {
    const { changes, controller } = clip();
    controller.fadeCurveKeyDown("out", press("ArrowUp"));
    expect(changes[0]?.target).toBe("fade-out");
  });

  it("takes a shape from its input, by index", () => {
    const { changes, commits, controller } = clip();
    controller.fadeCurveTypeAt("in", 2, new Event("change"));
    expect(changes).toStrictEqual([
      { reason: "input-change", shape: "fast", target: "fade-in" },
    ]);
    expect(commits).toHaveLength(1);
  });

  it("does nothing on a clip that is disabled, and commits nothing a change refused", () => {
    const off = clip({ disabled: true });
    off.controller.fadeCurveKeyDown("in", press("ArrowUp"));
    expect(off.changes).toStrictEqual([]);
    const refused = clip({ refuse: true });
    refused.controller.fadeCurveKeyDown("in", press("ArrowUp"));
    expect(refused.commits).toStrictEqual([]);
  });

  it("picks the shape from where a drag is under the header, and commits where it ended", async () => {
    const { changes, commits, controller } = clip();
    const box = document.createElement("div");
    box.setAttribute("data-timeline-clip", "");
    box.getBoundingClientRect = () => new DOMRect(0, 0, 100, 120);
    const header = document.createElement("div");
    header.setAttribute("data-timeline-clip-header", "");
    Object.defineProperty(header, "offsetHeight", { value: 20 });
    const handle = document.createElement("div");
    box.append(header, handle);
    document.body.append(box);
    const pointer = (type: string, clientY: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientY });
      Object.defineProperties(event, {
        isPrimary: { value: true },
        pointerId: { value: 1 },
      });
      return event as PointerEvent;
    };
    controller.fadeCurvePress("in", pointer("pointerdown", 70), handle);
    // 20px header, 100px of room: 20px from the top of the room is high, so fast.
    handle.dispatchEvent(pointer("pointermove", 40));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    handle.dispatchEvent(pointer("pointerup", 40));
    box.remove();
    expect(changes.at(-1)).toStrictEqual({
      reason: "drag",
      shape: "fast",
      target: "fade-in",
    });
    expect(commits.at(-1)).toStrictEqual({ reason: "drag", target: "fade-in" });
  });
});
