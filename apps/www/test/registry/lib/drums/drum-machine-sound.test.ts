import { describe, expect, test } from "bun:test";
import { KIT } from "@/registry/lib/drums/drum-machine";
import { createKitSound } from "@/registry/lib/drums/drum-machine-sound";

type Loose = Record<string | symbol, unknown>;

/** A context whose nodes stand in for the real ones, counting each kind it makes. */
function fakeContext() {
  const made = new Map<string, number>();
  const param = () => {
    const scheduled: Loose = { value: 0 };
    for (const name of [
      "cancelScheduledValues",
      "exponentialRampToValueAtTime",
      "linearRampToValueAtTime",
      "setTargetAtTime",
      "setValueAtTime",
    ]) {
      scheduled[name] = () => scheduled;
    }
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
  test("a first strike makes its own pad's voice, and the others once the page is idle", async () => {
    const { count, ctx } = fakeContext();
    const sound = createKitSound(KIT, { context: () => ctx });
    sound.strike("kit-kick", 1);
    expect(count("createStereoPanner")).toBe(1);
    // The kick plays through no room, so its strike makes none.
    expect(count("createConvolver")).toBe(0);
    await idleUntil(() => count("createStereoPanner") === PADS);
    expect(count("createStereoPanner")).toBe(PADS);
    // The room the snare and the clap share, their reverbs set alike: two convolvers.
    expect(count("createConvolver")).toBe(2);
    sound.dispose();
  });

  test("a pad struck before its turn makes its voice, its room with it, then", () => {
    const { count, ctx } = fakeContext();
    const sound = createKitSound(KIT, { context: () => ctx });
    sound.strike("kit-snare", 1);
    expect(count("createStereoPanner")).toBe(1);
    expect(count("createConvolver")).toBe(2);
    sound.dispose();
  });

  test("disposed, it makes no more voices", async () => {
    const { count, ctx } = fakeContext();
    const sound = createKitSound(KIT, { context: () => ctx });
    sound.strike("kit-kick", 1);
    sound.dispose();
    await idleUntil(() => false);
    expect(count("createStereoPanner")).toBe(1);
  });
});
