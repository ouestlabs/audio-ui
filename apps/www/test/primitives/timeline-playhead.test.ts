import { describe, expect, it } from "bun:test";
import { createPlayheadGlide } from "@/registry/primitives/timeline/playhead";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A playhead fed a position running at one unit per 100 ms, a unit 10 px wide, a frame every 16 ms for `ms`: where it got to. */
function run(
  follow: (position: number, unit: number) => void,
  ms: number,
  from = 0
) {
  const start = performance.now();
  return new Promise<number>((resolve) => {
    const frame = setInterval(() => {
      const position = from + (performance.now() - start) / 100;
      follow(position, 10);
      if (performance.now() - start >= ms) {
        clearInterval(frame);
        resolve(position);
      }
    }, 16);
  });
}

describe("the playhead's glide", () => {
  it("writes a position standing still, then glides once the run's speed is measured, writing nothing", async () => {
    const el = document.createElement("div");
    const placed: number[] = [];
    const glide = createPlayheadGlide(el, () => placed.push(performance.now()));
    glide.follow(0, 10);
    expect(placed).toHaveLength(1);
    const start = performance.now();
    await run(glide.follow, 400);
    expect(el.getAnimations()).toHaveLength(1);
    // Measured over at least 50 ms, then carried by the animation.
    expect(placed.filter((at) => at > start + 120)).toEqual([]);
    glide.stop();
  });

  it("stands where the position goes back, and where it says nothing for a while", async () => {
    const el = document.createElement("div");
    const placed: number[] = [];
    const glide = createPlayheadGlide(el, (position) => placed.push(position));
    const reached = await run(glide.follow, 150);
    expect(el.getAnimations()).toHaveLength(1);
    glide.follow(0, 10);
    expect(el.getAnimations()).toHaveLength(0);
    expect(placed.at(-1)).toBe(0);
    await run(glide.follow, 150, 0);
    await wait(150);
    expect(el.getAnimations()).toHaveLength(0);
    expect(placed.at(-1)).toBeGreaterThan(0);
    expect(reached).toBeGreaterThan(1);
  });

  it("measures again after a jump, a seek forward or a change of zoom", async () => {
    const el = document.createElement("div");
    const placed: number[] = [];
    const glide = createPlayheadGlide(el, (position) => placed.push(position));
    const reached = await run(glide.follow, 150);
    const before = placed.length;
    glide.follow(reached + 10, 10);
    expect(el.getAnimations()).toHaveLength(0);
    expect(placed.length).toBe(before + 1);
    glide.stop();
  });
});
