import { describe, expect, it } from "bun:test";
import { createModelAgent } from "../agent";
import { createLevels } from "./levels";

const output = () => createLevels({ id: "output", label: "Output level" });

/** A frame of samples per channel, each at `amplitude`. */
const at = (...amplitudes: number[]) =>
  amplitudes.map((amplitude) => [amplitude, -amplitude / 2, 0]);

const silence = at(0, 0);

/** The frame's levels and peaks to a tenth of a dB, its clipped channels. */
const shown = (levels: ReturnType<typeof output>) => {
  const { clipped, levels: now, peaks } = levels.source.getSnapshot();
  const tenth = (value: number) => Math.round(value * 10) / 10;
  return {
    clipped: [...clipped],
    levels: now.map(tenth),
    peaks: peaks.map(tenth),
  };
};

describe("Levels, measured", () => {
  it("rises with the loudest sample at once, either way, and falls 20 dB in 1.7 s once it drops", () => {
    const levels = output();
    levels.measure(at(0.5, -0.25), 0.016);
    expect(shown(levels).levels).toStrictEqual([-6, -12]);
    levels.measure(silence, 0.85);
    expect(shown(levels).levels).toStrictEqual([-16, -22]);
  });

  it("holds the peak 1.5 s at the loudest sample, then lets it fall as the level does", () => {
    const levels = output();
    levels.measure(at(0.5, 0.25), 0.016);
    levels.measure(silence, 1.4);
    expect(shown(levels)).toMatchObject({
      levels: [-22.5, -28.5],
      peaks: [-6, -12],
    });
    levels.measure(silence, 0.2);
    expect(shown(levels).peaks).toStrictEqual([-6, -12]);
    levels.measure(silence, 0.85);
    expect(shown(levels).peaks).toStrictEqual([-16, -22]);
  });

  it("lights a channel's clip with a sample at full scale or over it, for 3 s, and lets it go out", () => {
    const levels = output();
    levels.measure(at(1, 0.5), 0.016);
    expect(shown(levels).clipped).toStrictEqual([true, false]);
    levels.measure(at(0.5, 1.2), 0.016);
    expect(shown(levels).clipped).toStrictEqual([true, true]);
    levels.measure(silence, 2.9);
    expect(shown(levels).clipped).toStrictEqual([true, true]);
    // The left clipped a frame before the right, 16 ms.
    levels.measure(silence, 0.09);
    expect(shown(levels).clipped).toStrictEqual([false, true]);
    levels.measure(silence, 0.016);
    expect(shown(levels).clipped).toStrictEqual([false, false]);
  });

  it("is silent at first, -∞, and publishes nothing while silence lasts", () => {
    const levels = output();
    expect(levels.source.getSnapshot()).toStrictEqual({
      clipped: [false, false],
      highest: Number.NEGATIVE_INFINITY,
      levels: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
      peaks: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
    });
    let published = 0;
    levels.source.subscribe(() => {
      published += 1;
    });
    levels.measure(silence, 0.016);
    levels.measure(silence, 0.016);
    expect(published).toBe(0);
    levels.measure(at(0.5, 0.5), 0.016);
    levels.measure(silence, 0.016);
    expect(published).toBe(2);
    // The peak's hold over, then under -100 dB: silence again, then nothing more.
    levels.measure(silence, 2);
    levels.measure(silence, 9);
    expect(levels.source.getSnapshot()).toStrictEqual({
      clipped: [false, false],
      // The loudest sample is kept as it was measured, in single precision.
      highest: Math.fround(20 * Math.log10(0.5)),
      levels: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
      peaks: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
    });
    expect(published).toBe(4);
    levels.measure(silence, 0.016);
    expect(published).toBe(4);
  });

  it("measures a node's channels every animation frame, an analyser each, and leaves the levels silent once it stops", async () => {
    const levels = output();
    const connected: [string, number][] = [];
    let amplitude = 0.5;
    const analyser = (channel: number) => ({
      fftSize: 4,
      getFloatTimeDomainData: (buffer: Float32Array) =>
        buffer.fill(amplitude / (channel + 1)),
    });
    const splitter = {
      connect: (_to: unknown, channel: number) => {
        connected.push(["analyser", channel]);
      },
      disconnect: () => connected.push(["splitter gone", 0]),
    };
    const made: ReturnType<typeof analyser>[] = [];
    const node = {
      connect: () => connected.push(["splitter", 2]),
      context: {
        createAnalyser: () => {
          made.push(analyser(made.length));
          return made.at(-1);
        },
        createChannelSplitter: () => splitter,
      },
      disconnect: () => connected.push(["node gone", 0]),
    } as unknown as AudioNode;
    const stop = levels.listen(node);
    expect(connected).toStrictEqual([
      ["splitter", 2],
      ["analyser", 0],
      ["analyser", 1],
    ]);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(shown(levels).levels).toStrictEqual([-6, -12]);
    amplitude = 1;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(shown(levels).clipped).toStrictEqual([true, false]);
    stop();
    expect(connected.slice(3)).toStrictEqual([
      ["node gone", 0],
      ["splitter gone", 0],
    ]);
    expect(shown(levels)).toStrictEqual({
      clipped: [false, false],
      levels: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
      peaks: [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY],
    });
  });

  it("measures only what played since the last frame, not the older samples an analyser still holds", async () => {
    const levels = output();
    // 200 ms of samples: the older half at full scale, the newer 100 ms a quarter of it.
    const analyser = {
      fftSize: 9600,
      getFloatTimeDomainData: (buffer: Float32Array) => {
        buffer.fill(1, 0, 4800);
        buffer.fill(0.25, 4800);
      },
    };
    const node = {
      connect: () => undefined,
      context: {
        createAnalyser: () => analyser,
        createChannelSplitter: () => ({
          connect: () => undefined,
          disconnect: () => undefined,
        }),
        sampleRate: 48_000,
      },
      disconnect: () => undefined,
    } as unknown as AudioNode;
    const stop = levels.listen(node);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(shown(levels).levels).toStrictEqual([-12, -12]);
    expect(shown(levels).clipped).toStrictEqual([false, false]);
    stop();
  });
});

describe("Levels, as an agent reads them", () => {
  it("reads each channel's level and peak in dB, silence as -∞, and the channels that clipped", () => {
    const levels = output();
    const agent = createModelAgent();
    agent.register(levels);
    expect(agent.snapshot()).toStrictEqual([
      {
        actions: [],
        clipped: [],
        component: "signal",
        kind: "levels",
        label: "Output level",
        levels: { left: "-∞ dB", right: "-∞ dB" },
        peaks: { left: "-∞ dB", right: "-∞ dB" },
        ref: "output",
        unit: "dBFS",
      },
    ]);
    levels.measure(at(1.2, 0.25), 0.016);
    levels.measure(at(0.5, 0.25), 0.016);
    expect(agent.snapshot()[0]).toMatchObject({
      clipped: ["left"],
      levels: { left: "1.4 dB", right: "-12 dB" },
      peaks: { left: "1.6 dB", right: "-12 dB" },
    });
  });

  it("takes no action, and says so", async () => {
    const agent = createModelAgent();
    agent.register(output());
    const result = await agent.act({
      steps: [{ action: "set", args: [-6], ref: "Output level" }],
    });
    expect(result.error?.message).toBe(
      "Output level (output) is a reading: it takes no action. Read it in the snapshot."
    );
  });

  it("MIX-011: keeps the loudest sample of any channel until cleared, over 0 dBFS when it went over full scale", () => {
    const levels = output();
    levels.measure(at(0.5, 1.5), 0.016);
    levels.measure(at(0.25, 0.25), 0.016);
    expect(levels.source.getSnapshot().highest).toBeCloseTo(
      20 * Math.log10(1.5),
      5
    );
    levels.measure(silence, 9);
    expect(levels.source.getSnapshot().highest).toBeGreaterThan(0);
    levels.clear();
    expect(levels.source.getSnapshot().highest).toBe(Number.NEGATIVE_INFINITY);
    levels.measure(at(0.5, 0.5), 0.016);
    expect(levels.source.getSnapshot().highest).toBeCloseTo(
      20 * Math.log10(0.5),
      5
    );
  });
});
