import { describe, expect, it } from "bun:test";
import { createSequence, type Item } from "@/models/sequence";
import { createTransport } from "@/models/transport";
import { createStepPlayer } from "./steps";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A step on `lane` at `start` beats. */
const step = (lane: string, start: number): Item => ({
  id: `${lane}-${start}`,
  lane,
  length: 0.25,
  start,
  velocity: 0.8,
});

/**
 * A pattern at 120 BPM (a beat is half a second) played on a clock the test
 * moves: the kick on one, the hat on the and, the snare on two. What is told
 * reads as `lane@time`.
 */
function setUp(latency = 0) {
  const time = { now: 10 };
  const transport = createTransport({ clock: () => time.now });
  const pattern = createSequence(
    {
      id: "pattern",
      kind: "steps",
      label: "Pattern",
      lanes: [
        { id: "kick", label: "Kick" },
        { id: "hat", label: "Hat" },
        { id: "snare", label: "Snare" },
        { id: "clap", label: "Clap" },
      ],
      length: 4,
      step: 0.25,
    },
    { items: [step("kick", 0), step("hat", 0.5), step("snare", 1)] }
  );
  const told: string[] = [];
  const hushed = { count: 0 };
  const player = createStepPlayer({
    clock: () => ({
      get currentTime() {
        return time.now;
      },
      outputLatency: latency,
      sampleRate: 48_000,
    }),
    hush: () => {
      hushed.count += 1;
    },
    play: (played, when) => told.push(`${played.lane}@${when.toFixed(3)}`),
    sequence: pattern,
    transport,
  });
  /** Moves the clock to `now` and lets the player wake once. */
  const at = async (now: number) => {
    time.now = now;
    await wait(40);
  };
  return { at, hushed, pattern, player, told, transport };
}

describe("createStepPlayer", () => {
  it("tells each step when it sounds, the first at once", async () => {
    const { at, player, told, transport } = setUp();
    transport.play();
    expect(told).toStrictEqual(["kick@10.000"]);
    await at(11);
    expect(told).toStrictEqual(["kick@10.000", "hat@10.250", "snare@10.500"]);
    player.dispose();
  });

  it("tells the step a play begins on, though the transport has moved on since it began", () => {
    const time = { now: 10 };
    // The page's clock moves a tenth of a millisecond each time it is read.
    const transport = createTransport({
      clock: () => {
        time.now += 0.0001;
        return time.now;
      },
    });
    const told: string[] = [];
    const player = createStepPlayer({
      clock: () => ({ currentTime: time.now, sampleRate: 48_000 }),
      hush: () => undefined,
      play: (played) => told.push(played.lane),
      sequence: { get: () => [step("kick", 0)] },
      transport,
    });
    transport.play();
    expect(told).toStrictEqual(["kick"]);
    player.dispose();
  });

  it("tells the step a play begins on, though making the clock took a while", () => {
    const time = { now: 10 };
    const transport = createTransport({ clock: () => time.now });
    const told: string[] = [];
    const player = createStepPlayer({
      // Making the page's audio takes 20 ms, the transport playing on.
      clock: () => {
        time.now += 0.02;
        return { currentTime: 0, sampleRate: 48_000 };
      },
      hush: () => undefined,
      play: (played, at) => told.push(`${played.lane}@${at.toFixed(3)}`),
      sequence: { get: () => [step("kick", 0), step("hat", 0.5)] },
      transport,
    });
    transport.play();
    expect(told).toStrictEqual(["kick@-0.020"]);
    player.dispose();
  });

  it("tells each step the speakers' delay early, the one a play begins on at once", async () => {
    const { at, player, told, transport } = setUp(0.02);
    transport.play();
    await at(11);
    expect(told).toStrictEqual(["kick@9.980", "hat@10.230", "snare@10.480"]);
    player.dispose();
  });

  it("plays round the loop", async () => {
    const { at, player, told, transport } = setUp();
    transport.loop(0, 2);
    transport.play();
    await at(10.6);
    await at(11.2);
    await at(12.05);
    expect(told.filter((each) => each.startsWith("kick"))).toStrictEqual([
      "kick@10.000",
      "kick@11.000",
      "kick@12.000",
    ]);
    player.dispose();
  });

  it("takes back what is told on a stop, and tells nothing after", async () => {
    const { at, hushed, player, told, transport } = setUp();
    transport.play();
    await at(10.2);
    transport.stop();
    expect(hushed.count).toBe(1);
    await at(12);
    expect(told).toStrictEqual(["kick@10.000", "hat@10.250"]);
    player.dispose();
  });

  it("takes back what is told on a seek, and plays on from there at once", async () => {
    const { at, hushed, player, told, transport } = setUp();
    transport.play();
    await at(10.2);
    transport.seek(1);
    expect(hushed.count).toBe(1);
    expect(told).toStrictEqual(["kick@10.000", "hat@10.250", "snare@10.200"]);
    player.dispose();
  });

  it("goes on from what is told when the tempo changes: no step twice, none taken back", async () => {
    const { at, hushed, player, told, transport } = setUp();
    transport.play();
    await at(10.1);
    transport.tempo.set(60);
    await at(11);
    expect(told).toStrictEqual(["kick@10.000", "hat@10.400", "snare@10.900"]);
    expect(hushed.count).toBe(0);
    player.dispose();
  });

  it("hears a step added on the next round", async () => {
    const { at, pattern, player, told, transport } = setUp();
    transport.loop(0, 2);
    transport.play();
    await at(10.6);
    pattern.edit([{ item: step("clap", 0.5), type: "add" }]);
    await at(11.3);
    expect(told.filter((each) => each.startsWith("clap"))).toStrictEqual([
      "clap@11.250",
    ]);
    player.dispose();
  });

  it("tells each step where it is heard: an off-beat late, as a swing plays it", async () => {
    const time = { now: 10 };
    const transport = createTransport({ clock: () => time.now });
    const told: string[] = [];
    const player = createStepPlayer({
      clock: () => ({
        get currentTime() {
          return time.now;
        },
        sampleRate: 48_000,
      }),
      // The off-beat sixteenths a tenth of a beat late.
      heardAt: (played) =>
        played.start % 0.5 === 0.25 ? played.start + 0.1 : played.start,
      hush: () => undefined,
      play: (played, when) => told.push(`${played.lane}@${when.toFixed(3)}`),
      sequence: {
        get: () => [step("hat", 0.25), step("kick", 0), step("hat", 0.5)],
      },
      transport,
    });
    transport.play();
    time.now = 11;
    await wait(40);
    expect(told).toStrictEqual(["kick@10.000", "hat@10.175", "hat@10.250"]);
    player.dispose();
  });

  it("tells every step once and on time at every tempo, 20 to 999 BPM, round and round the loop", () => {
    for (const bpm of [20, 60, 120, 174, 300, 999]) {
      const time = { now: 10 };
      const transport = createTransport({ clock: () => time.now });
      transport.tempo.set(bpm);
      transport.loop(0, 4);
      const told: number[] = [];
      const player = createStepPlayer({
        clock: () => ({
          get currentTime() {
            return time.now;
          },
          sampleRate: 48_000,
        }),
        hush: () => undefined,
        play: (_, when) => told.push(when),
        // Every sixteenth of the bar on.
        sequence: {
          get: () =>
            Array.from({ length: 16 }, (_, index) => step("hat", index * 0.25)),
        },
        transport,
      });
      const stepSeconds = 15 / bpm;
      const until = 10 + 2.5 * 16 * stepSeconds;
      transport.play();
      // The timer's ticks, every 25 ms, for two turns of the loop and a half.
      while (time.now < until) {
        time.now += 0.025;
        player.tick();
      }
      const heard = told.filter((when) => when < until - 1e-6);
      const expected = heard.map((_, index) => 10 + index * stepSeconds);
      // Each on its sample, none missed, none twice.
      expect(
        Math.max(
          ...heard.map((when, index) => Math.abs(when - (expected[index] ?? 0)))
        )
      ).toBeLessThan(1 / 48_000);
      expect(heard).toHaveLength(40);
      player.dispose();
    }
  });
});
