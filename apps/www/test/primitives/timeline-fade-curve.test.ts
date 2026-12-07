import { describe, expect, it } from "bun:test";
import type {
  ClipValue,
  FadeShape,
} from "@/registry/primitives/timeline/clip.ts";
import {
  type ClipChangeEventDetails,
  type ClipCommitEventDetails,
  createClipController,
} from "@/registry/primitives/timeline/clip-controller.ts";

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

describe("a fade's handle", () => {
  const pointer = (el: HTMLElement, type: string, clientX: number) => {
    const event = new PointerEvent(type, {
      bubbles: true,
      button: 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX,
      pointerId: 1,
    });
    el.dispatchEvent(event);
    return event;
  };
  const frame = () => new Promise((done) => requestAnimationFrame(done));
  const make = () => {
    const made = clip();
    const lane = document.createElement("div");
    const handle = document.createElement("div");
    lane.appendChild(handle);
    document.body.appendChild(lane);
    return { ...made, handle, lane };
  };

  it("takes the next curve when only clicked, and says it was a click", () => {
    const { changes, commits, controller, handle, lane } = make();
    controller.press(
      "fade-in",
      pointer(handle, "pointerdown", 10),
      handle,
      lane
    );
    pointer(handle, "pointerup", 11);
    expect(changes).toStrictEqual([
      { reason: "click", shape: "fast", target: "fade-in" },
    ]);
    expect(commits).toStrictEqual([{ reason: "click", target: "fade-in" }]);
    lane.remove();
  });

  it("keeps its curve when dragged, its length moving instead", async () => {
    const { changes, controller, handle, lane } = make();
    controller.press(
      "fade-in",
      pointer(handle, "pointerdown", 10),
      handle,
      lane
    );
    pointer(handle, "pointermove", 40);
    await frame();
    pointer(handle, "pointerup", 40);
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every((each) => each.reason === "drag")).toBe(true);
    expect(changes.every((each) => each.shape === "linear")).toBe(true);
    lane.remove();
  });
});
