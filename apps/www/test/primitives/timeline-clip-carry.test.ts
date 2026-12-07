import { describe, expect, it } from "bun:test";
import {
  type ClipOptions,
  createClipController,
} from "@/registry/primitives/timeline/clip-controller.ts";

const options: ClipOptions = {
  defaultValue: { fadeIn: 0, fadeOut: 0, length: 4, offset: 0, start: 0 },
  duration: 8,
  grid: { offset: 0, step: 0 },
  largeStep: 1,
  minLength: 0.25,
  movable: true,
  step: 0.25,
  zoom: null,
};

describe("a clip carried by the move of another", () => {
  it("is drawn on the lane it goes to, as tall as it, then back on its own", () => {
    const clip = createClipController(options);
    clip.carry(120, 56);
    expect(clip.getSnapshot()).toMatchObject({
      carried: true,
      dragging: false,
      dragHeight: 56,
      dragOffset: 120,
    });
    clip.carry(0);
    expect(clip.getSnapshot()).toMatchObject({
      carried: false,
      dragHeight: undefined,
      dragOffset: 0,
    });
  });

  it("held, is drawn where the app puts it, and back once the move ends, which it tells", () => {
    let ended = 0;
    const held = createClipController({
      ...options,
      onDragEnd: () => {
        ended += 1;
      },
    });
    const handle = document.createElement("div");
    document.body.appendChild(handle);
    const at = { button: 0, clientX: 10, clientY: 10, pointerId: 7 };
    held.press("move", new PointerEvent("pointerdown", at), handle, null);
    held.carry(56, 40);
    expect(held.getSnapshot()).toMatchObject({
      carried: true,
      dragging: true,
      dragOffset: 56,
    });
    document.dispatchEvent(new PointerEvent("pointerup", at));
    expect(held.getSnapshot()).toMatchObject({
      carried: false,
      dragging: false,
      dragOffset: 0,
    });
    expect(ended).toBe(1);
    handle.remove();
  });
});
