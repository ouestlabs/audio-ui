import { describe, expect, test } from "bun:test";
import { extremesIn, outlinedOf } from "@/registry/lib/editing/change-outline";

/** A channel of pseudo-random samples, the same each time. */
const noise = (length: number) => {
  let x = 7;
  return Float32Array.from({ length }, () => {
    x = (Math.imul(x, 1_664_525) + 1_013_904_223) >>> 0;
    return x / 2 ** 31 - 1;
  });
};

describe("extremesIn", () => {
  test("gives the quietest and loudest of any stretch, its leaves and its ends, as a scan does", async () => {
    const channel = noise(3000);
    const [read] = await outlinedOf([channel]);
    if (!read) {
      throw new Error("no channel");
    }
    for (const [from, to] of [
      [0, 3000],
      [10, 12],
      [255, 257],
      [256, 512],
      [100, 2900],
      [1500.4, 1501.2],
      [2990, 9999],
    ] as const) {
      const part = channel.subarray(
        Math.floor(from),
        Math.min(3000, Math.ceil(to))
      );
      expect(extremesIn(read, from, to)).toEqual([
        Math.min(...part),
        Math.max(...part),
      ]);
    }
  });

  test("reads a channel once, and nothing past its end", async () => {
    const channel = noise(600);
    const [first, second] = await Promise.all([
      outlinedOf([channel]),
      outlinedOf([channel]),
    ]);
    expect(first[0]).toBe(second[0] as (typeof first)[0]);
    expect(extremesIn(first[0] as (typeof first)[0], 700, 800)).toEqual([0, 0]);
  });
});
