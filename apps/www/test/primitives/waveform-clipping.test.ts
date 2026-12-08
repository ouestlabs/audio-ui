import { describe, expect, it } from "bun:test";
import { createAgent } from "@ui-sdk/core/agent";
import { mount } from "@ui-sdk/core/testing";
import {
  clippedRows,
  clippingOf,
} from "@/registry/primitives/waveform/clipping.ts";
import { waveform } from "@/registry/primitives/waveform/core.ts";
import { frameTicks } from "@/registry/primitives/waveform/ruler.ts";

const RATE = 1000;
const samples = (length: number, over: Record<number, number> = {}) => {
  const made = new Float32Array(length).fill(0.1);
  for (const [at, value] of Object.entries(over)) {
    made[Number(at)] = value;
  }
  return made;
};

describe("where a sound clips", () => {
  it("finds each stretch at full scale or past it, and where it crosses", () => {
    const loud = samples(8000, { 1000: 1.2, 1500: -1, 4000: -1.5 });
    expect(clippedRows([[samples(8000)], [loud]], RATE)).toStrictEqual([
      { channel: 1, over: 1, range: [1, 1.501], under: 1.5 },
      { channel: 1, over: null, range: [4, 4.001], under: 4 },
    ]);
  });

  it("gives an agent few of them, the nearest joined", () => {
    const every = Object.fromEntries(
      Array.from({ length: 100 }, (_, index) => [index * 2000, 1])
    );
    const read = clippingOf(clippedRows([[samples(200_000, every)]], RATE));
    expect(read.length).toBeLessThanOrEqual(32);
    expect(read.at(0)?.range[0]).toBe(0);
    expect(read.at(-1)?.range[1]).toBe(198.001);
  });
});

describe("the frame around the sound", () => {
  it("squares paper between the ticks, never finer than a sample", () => {
    const lines = frameTicks([0, 1], 600, "lines", RATE);
    const paper = frameTicks([0, 1], 600, "paper", RATE);
    expect(frameTicks([0, 1], 600, "none", RATE)).toStrictEqual([]);
    expect(lines.some(({ fine }) => fine)).toBe(false);
    expect(paper.filter(({ fine }) => !fine).length).toBe(lines.length);
    expect(paper.length).toBeGreaterThan(lines.length);
    const near = frameTicks([0, 0.004], 1000, "paper", RATE);
    expect(near.some(({ fine }) => fine)).toBe(false);
  });

  it("is worn by an agent, who reads where the sound clips", async () => {
    const reports: unknown[] = [];
    const view = mount(
      waveform,
      {
        channels: [samples(8000, { 2000: 1.2 })],
        duration: 8,
        onFrameLookChange: (look: unknown) => reports.push(look),
      },
      '<root aria-label="Take"><control><grid/><edges/><clipping/><input aria-label="Position"/></control><ruler/></root>'
    );
    const agent = createAgent();
    const read = () =>
      agent.snapshot().find(({ label }) => label === "Take") as unknown as {
        clipping: unknown;
        frameLook: unknown;
      };
    const part = (name: string) =>
      document.querySelector(`[data-slot="waveform-${name}"]`) as HTMLElement;
    const wear = (look: object) =>
      agent.act({
        steps: [{ action: "setFrameLook", args: [look], ref: "Take" }],
      });
    try {
      expect(read().frameLook).toStrictEqual({
        clipping: "marked",
        edges: "faded",
        grid: "lines",
        ruler: "labels",
      });
      expect(read().clipping).toStrictEqual([
        { channel: 0, range: [2, 2.001] },
      ]);
      expect(part("clipping").hidden).toBe(false);
      await wear({ clipping: "none", edges: "cut", grid: "paper" });
      expect(reports).toStrictEqual([
        { clipping: "none", edges: "cut", grid: "paper", ruler: "labels" },
      ]);
      expect(part("clipping").hidden).toBe(true);
      expect(part("edges").hidden).toBe(true);
      expect(part("grid").dataset.grid).toBe("paper");
      expect((await wear({ grid: "dots" })).error?.message).toContain("paper");
    } finally {
      view.unmount();
    }
  });
});
