import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { createPlayheadGlide } from "@/registry/primitives/timeline/playhead";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The page's clock, moved by the frames below: happy-dom's animations read it too. */
let clock = 1000;
let held: ReturnType<typeof spyOn> | undefined;

beforeEach(() => {
  held = spyOn(performance, "now").mockImplementation(() => clock);
});

afterEach(() => {
  held?.mockRestore();
});

/** Feeds a playhead a position running at one unit per 100 ms, a unit 10 px wide, a frame every 16 ms for `ms`: where it got to. */
function run(
  follow: (position: number, unit: number) => void,
  ms: number,
  from = 0
) {
  let position = from;
  for (let elapsed = 0; elapsed <= ms; elapsed += 16) {
    position = from + elapsed / 100;
    follow(position, 10);
    clock += 16;
  }
  return position;
}

describe("the playhead's glide", () => {
  it("writes a position standing still, then glides once the run's speed is measured, writing nothing", () => {
    const el = document.createElement("div");
    const placed: number[] = [];
    const glide = createPlayheadGlide(el, () => placed.push(clock));
    glide.follow(0, 10);
    expect(placed).toHaveLength(1);
    clock += 16;
    const start = clock;
    run(glide.follow, 400, 0.16);
    expect(el.getAnimations()).toHaveLength(1);
    // Measured over at least 50 ms, then carried by the animation.
    expect(placed.filter((at) => at > start + 64)).toEqual([]);
    glide.stop();
  });

  it("stands where the position goes back, and where it says nothing for a while", async () => {
    const el = document.createElement("div");
    const placed: number[] = [];
    const glide = createPlayheadGlide(el, (position) => placed.push(position));
    const reached = run(glide.follow, 160);
    expect(el.getAnimations()).toHaveLength(1);
    glide.follow(0, 10);
    expect(el.getAnimations()).toHaveLength(0);
    expect(placed.at(-1)).toBe(0);
    clock += 16;
    run(glide.follow, 160, 0.16);
    expect(el.getAnimations()).toHaveLength(1);
    clock += 200;
    await wait(150);
    expect(el.getAnimations()).toHaveLength(0);
    expect(placed.at(-1)).toBeGreaterThan(0);
    expect(reached).toBeGreaterThan(1);
  });

  it("measures again after a jump, a seek forward or a change of zoom", () => {
    const el = document.createElement("div");
    const placed: number[] = [];
    const glide = createPlayheadGlide(el, (position) => placed.push(position));
    const reached = run(glide.follow, 160);
    const before = placed.length;
    glide.follow(reached + 10, 10);
    expect(el.getAnimations()).toHaveLength(0);
    expect(placed.length).toBe(before + 1);
    glide.stop();
  });
});
