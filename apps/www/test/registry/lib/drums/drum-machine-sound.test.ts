import { describe, expect, test } from "bun:test";
import { KIT } from "@/registry/lib/drums/drum-machine";
import { createKitSound } from "@/registry/lib/drums/drum-machine-sound";

type Loose = Record<string | symbol, unknown>;

/** A value set on a param at a time, as a stand-in context records it. */
interface Scheduled {
  param: unknown;
  time: number;
  value: number;
}

/** A context whose nodes stand in for the real ones, counting each kind it makes and recording each value set at a time. */
function fakeContext() {
  const made = new Map<string, number>();
  const set: Scheduled[] = [];
  const param = () => {
    const scheduled: Loose = { value: 0 };
    for (const name of [
      "cancelScheduledValues",
      "exponentialRampToValueAtTime",
      "linearRampToValueAtTime",
      "setTargetAtTime",
    ]) {
      scheduled[name] = () => scheduled;
    }
    scheduled.setValueAtTime = (value: number, time: number) => {
      set.push({ param: scheduled, time, value });
      return scheduled;
    };
    return scheduled;
  };
  const context: Loose = {
    createBuffer: (channels: number, length: number, sampleRate: number) => ({
      copyToChannel: () => undefined,
      duration: length / sampleRate,
      getChannelData: () => new Float32Array(length),
      length,
      numberOfChannels: channels,
      sampleRate,
    }),
    currentTime: 0,
    resume: () => Promise.resolve(),
    sampleRate: 48_000,
  };
  const node = (): Loose =>
    new Proxy<Loose>(
      {
        connect: (to: unknown) => to,
        context,
        disconnect: () => undefined,
        start: () => undefined,
        stop: () => undefined,
      },
      {
        get: (target, key) => {
          target[key] ??= param();
          return target[key];
        },
      }
    );
  context.destination = node();
  const ctx = new Proxy(context, {
    get: (target, key) => {
      if (key in target || typeof key !== "string") {
        return target[key];
      }
      return () => {
        made.set(key, (made.get(key) ?? 0) + 1);
        return node();
      };
    },
  });
  return {
    count: (kind: string) => made.get(kind) ?? 0,
    ctx: ctx as unknown as AudioContext,
    set,
  };
}

/** Lets the idle moments pass until `done`, or a while. */
async function idleUntil(done: () => boolean, turns = 100): Promise<void> {
  if (turns === 0 || done()) {
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, 5));
  return idleUntil(done, turns - 1);
}

const PADS = KIT.chains.length;

describe("the kit's sound", () => {
  test("a first strike builds its own pad's chain, and the others once the page is idle", async () => {
    const { count, ctx } = fakeContext();
    const sound = createKitSound(KIT, { context: () => ctx });
    sound.strike("kit-kick", 1);
    // A chain of the rack splits its sound once, for its pan.
    expect(count("createChannelSplitter")).toBe(1);
    // The kick plays through no room, so its strike makes none.
    expect(count("createConvolver")).toBe(0);
    await idleUntil(() => count("createChannelSplitter") === PADS);
    expect(count("createChannelSplitter")).toBe(PADS);
    // The rooms of the snare and the clap, two convolvers each.
    expect(count("createConvolver")).toBe(4);
    sound.dispose();
  });

  test("a pad struck before its turn builds its chain, its room with it, then", () => {
    const { count, ctx } = fakeContext();
    const sound = createKitSound(KIT, { context: () => ctx });
    sound.strike("kit-snare", 1);
    expect(count("createChannelSplitter")).toBe(1);
    expect(count("createConvolver")).toBe(2);
    sound.dispose();
  });

  test("disposed, it builds no more chains", async () => {
    const { count, ctx } = fakeContext();
    const sound = createKitSound(KIT, { context: () => ctx });
    sound.strike("kit-kick", 1);
    sound.dispose();
    await idleUntil(() => false);
    expect(count("createChannelSplitter")).toBe(1);
  });

  test("a pad that plays a recording plays it, once its recordings are given", () => {
    const { count, ctx } = fakeContext();
    const sound = createKitSound(
      {
        ...KIT,
        chains: KIT.chains.map((chain) =>
          chain.id === "kit-rim"
            ? {
                ...chain,
                devices: [],
                pad: {
                  note: 37,
                  sound: {
                    decay: 1,
                    kind: "sample",
                    recording: "shaker",
                    tune: 0,
                  },
                },
              }
            : chain
        ),
      },
      { context: () => ctx }
    );
    sound.setRecordings(
      new Map([
        [
          "shaker",
          {
            channels: [new Float32Array(480)],
            name: "Shaker",
            sampleRate: 48_000,
          },
        ],
      ])
    );
    sound.strike("kit-rim", 1);
    expect(count("createBufferSource")).toBe(1);
    sound.dispose();
  });

  test("a stop silences the hits told after it as they come, and the next hit opens its pad again", () => {
    const { ctx, set } = fakeContext();
    const sound = createKitSound(KIT, { context: () => ctx });
    sound.strike("kit-kick", 0.5, 1);
    sound.strike("kit-kick", 0.5, 2);
    // The pad's own gain opens at each hit told.
    const opened = set
      .filter((each) => each.value === 1 && each.time === 1)
      .map((each) => each.param);
    expect(opened.length).toBeGreaterThan(0);
    const closedAt = (time: number) =>
      set.some(
        (each) =>
          each.value === 0 && each.time === time && opened.includes(each.param)
      );
    expect(closedAt(1)).toBe(false);
    sound.hush();
    // Closed as the first hit told after the stop comes.
    expect(closedAt(1)).toBe(true);
    sound.strike("kit-kick", 0.5, 3);
    expect(
      set.some(
        (each) =>
          each.value === 1 && each.time === 3 && opened.includes(each.param)
      )
    ).toBe(true);
    sound.dispose();
  });
});
