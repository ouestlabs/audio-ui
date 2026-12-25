import { afterEach, describe, expect, it } from "bun:test";
import { createClipController } from "@/registry/primitives/timeline/clip-controller.ts";
import { createTimelineController } from "@/registry/primitives/timeline/position.ts";
import { createRegionController } from "@/registry/primitives/timeline/region-controller.ts";
import { createTrackController } from "@/registry/primitives/timeline/track-controller.ts";

const FRAME_MS = 40;
const frame = () => new Promise((resolve) => setTimeout(resolve, FRAME_MS));
const grid = { offset: 0, step: 0 };

/** A finger: its press, its moves and its lift, told to the document as the browser does. */
const finger = (pointerId: number) => {
  const event = (type: string, clientX: number, clientY = 10) =>
    new PointerEvent(type, {
      button: 0,
      buttons: 1,
      clientX,
      clientY,
      isPrimary: pointerId === 1,
      pointerId,
      pointerType: "touch",
    });
  return {
    down: (x: number, y?: number) => event("pointerdown", x, y),
    lift: (x: number, y?: number) =>
      document.dispatchEvent(event("pointerup", x, y)),
    move: async (x: number, y?: number) => {
      document.dispatchEvent(event("pointermove", x, y));
      await frame();
    },
  };
};

const handle = document.createElement("div");
const lane = document.createElement("div");
handle.getBoundingClientRect = () => new DOMRect(0, 0, 800, 40);
lane.getBoundingClientRect = () => new DOMRect(0, 0, 800, 40);
document.body.appendChild(handle);
document.body.appendChild(lane);
afterEach(() => {
  finger(1).lift(0);
  finger(2).lift(0);
});

const clipOf = (told: {
  committed?: (start: number) => void;
  ended?: () => void;
  shaped?: (shape: string | undefined) => void;
}) =>
  createClipController({
    defaultValue: { fadeIn: 1, fadeOut: 0, length: 2, offset: 0, start: 0 },
    duration: 8,
    grid,
    largeStep: 1,
    minLength: 0.25,
    movable: true,
    onDragEnd: told.ended,
    onValueCommit: ({ fadeInShape, start }) => {
      told.committed?.(start);
      told.shaped?.(fadeInShape);
    },
    step: 0.25,
    zoom: null,
  });

const regionOf = (committed: (readonly number[])[]) =>
  createRegionController({
    defaultValue: [0, 2],
    drawable: true,
    duration: 8,
    grid,
    largeStep: 1,
    minLength: 0.25,
    movable: true,
    onValueCommit: (value) => committed.push(value),
    step: 0.25,
    zoom: null,
  });

const timelineOf = (committed: number[]) =>
  createTimelineController({
    duration: 8,
    grid,
    largeStep: 1,
    maxZoom: 100,
    minZoom: 1,
    onPositionCommitted: (value) => committed.push(value),
    step: 0.25,
  });

describe("a second finger, while a first drags", () => {
  it("leaves a clip to the first, which commits it", async () => {
    const committed: number[] = [];
    let ended = 0;
    const clip = clipOf({
      committed: (start) => committed.push(start),
      ended: () => {
        ended += 1;
      },
    });
    const [first, second] = [finger(1), finger(2)];
    clip.press("move", first.down(100), handle, lane);
    await first.move(200);
    clip.press("move", second.down(400), handle, lane);
    second.lift(400);
    expect(clip.getSnapshot().dragging).toBe(true);
    await first.move(300);
    first.lift(300);
    expect(committed).toEqual([2]);
    expect(ended).toBe(1);
    expect(clip.getSnapshot().dragging).toBe(false);
  });

  it("leaves a region to the first, moved or drawn", async () => {
    const committed: (readonly number[])[] = [];
    const region = regionOf(committed);
    const [first, second] = [finger(1), finger(2)];
    region.press("both", first.down(100), handle, lane);
    await first.move(200);
    region.press("end", second.down(400), handle, lane);
    second.lift(400);
    await first.move(300);
    first.lift(300);
    expect(committed).toEqual([[2, 4]]);

    // The lane listens for a press of its own.
    const drawing = finger(1);
    const press = drawing.down(500);
    lane.dispatchEvent(press);
    region.pressDraw(press, lane);
    await drawing.move(600);
    const other = second.down(100);
    lane.dispatchEvent(other);
    region.pressDraw(other, lane);
    second.lift(100);
    await drawing.move(700);
    drawing.lift(700);
    expect(committed).toEqual([
      [2, 4],
      [5, 7],
    ]);
  });

  for (const [on, press] of [
    ["the ruler", "pressRuler"],
    ["a lane", "pressSeek"],
  ] as const) {
    it(`leaves the playhead to the first, on ${on}`, async () => {
      const committed: number[] = [];
      const timeline = timelineOf(committed);
      const [first, second] = [finger(1), finger(2)];
      timeline[press](first.down(100), handle, lane);
      await first.move(200);
      timeline[press](second.down(700), handle, lane);
      second.lift(700);
      await first.move(300);
      first.lift(300);
      expect(committed).toEqual([3]);
    });
  }

  it("leaves a track's height to the first", async () => {
    const committed: (number | undefined)[] = [];
    let height = 40;
    const track = createTrackController({
      largeStep: 10,
      max: 400,
      measure: () => height,
      min: 10,
      onHeightChange: (next) => {
        height = next ?? 0;
        return true;
      },
      onHeightCommitted: (value) => committed.push(value),
      step: 1,
    });
    const [first, second] = [finger(1), finger(2)];
    track.press(first.down(10, 10), handle);
    await first.move(10, 30);
    track.press(second.down(10, 10), handle);
    second.lift(10, 10);
    await first.move(10, 50);
    first.lift(10, 50);
    expect(committed).toEqual([80]);
    expect(track.getSnapshot().resizing).toBe(false);
  });
});

describe("a finger whose lift was missed", () => {
  it("commits the drag it left when it presses again, then starts another", async () => {
    const committed: number[] = [];
    const clip = clipOf({ committed: (start) => committed.push(start) });
    const first = finger(1);
    clip.press("move", first.down(100), handle, lane);
    await first.move(200);
    clip.press("move", first.down(200), handle, lane);
    expect(committed).toEqual([1]);
    await first.move(300);
    first.lift(300);
    expect(committed).toEqual([1, 2]);
  });
});

describe("a fade's handle", () => {
  it("steps to the next curve on a click, and not when the browser takes the press over", () => {
    const shapes: (string | undefined)[] = [];
    const clip = clipOf({ shaped: (shape) => shapes.push(shape) });
    const first = finger(1);
    clip.press("fade-in", first.down(100), handle, lane);
    document.dispatchEvent(
      new PointerEvent("pointercancel", { pointerId: 1, pointerType: "touch" })
    );
    expect(shapes).toEqual([]);
    clip.press("fade-in", first.down(100), handle, lane);
    first.lift(100);
    expect(shapes).toEqual(["fast"]);
  });
});
