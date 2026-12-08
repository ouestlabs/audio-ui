import { describe, expect, it } from "bun:test";
import {
  createAudition,
  createSound,
  stretchOf,
} from "@/registry/lib/editing/audio-editor-sound";
import type { WaveformEdit } from "@/registry/primitives/waveform/core";

const tick = () => new Promise((resolve) => setTimeout(resolve, 1));

/** A sound that makes a script when it is told to. */
function engineOf() {
  const made: string[] = [];
  const log: string[] = [];
  let done: (output: unknown) => void = () => undefined;
  const engine = {
    pause: () => {
      engine.playing = false;
      log.push("pause");
    },
    play: () => {
      engine.playing = true;
      log.push("play");
      return Promise.resolve();
    },
    playing: false,
    run: () => {
      made.push(engine.script);
      return new Promise((resolve) => {
        done = resolve;
      });
    },
    script: "",
    time: 0,
  };
  return {
    engine,
    finish: async () => {
      done({});
      await tick();
    },
    log,
    made,
  };
}

const gain = (db: number) => ({
  edit: { db, range: [1, 5], track: null, type: "gain" } as WaveformEdit,
  range: [1, 5] as const,
  time: 1,
  track: null,
});

describe("an edit heard while it is made", () => {
  it("is 2 seconds of it at most, from a little before the moment held, kept while that is in them", () => {
    expect(stretchOf({ range: [1, 9], time: 1 }, null)).toEqual([1, 3]);
    expect(stretchOf({ range: [1, 1.4], time: 1 }, null)).toEqual([1, 1.4]);
    const held = stretchOf({ range: [1, 9], time: 4 }, null);
    expect(held).toEqual([3.5, 5.5]);
    expect(stretchOf({ range: [1, 9], time: 5 }, held)).toBe(held);
    expect(stretchOf({ range: [1, 9], time: 7 }, held)).toEqual([6.5, 8.5]);
  });

  it("is made one at a time, the last asked next, and goes on where it plays", async () => {
    const { engine, finish, log, made } = engineOf();
    const audition = createAudition(engine, (edit) =>
      edit?.type === "gain" ? `${edit.db}` : "0"
    );
    audition.play(gain(-1));
    audition.play(gain(-2));
    audition.play(gain(-3));
    expect(made).toEqual(["-1.crop({ at: 1, d: 2 })"]);
    await finish();
    expect(made.at(-1)).toBe("-3.crop({ at: 1, d: 2 })");
    await finish();
    expect([made.length, log]).toEqual([2, ["play"]]);
  });

  it("stays silent once it is let go, what was being made too", async () => {
    const { engine, finish, log } = engineOf();
    const audition = createAudition(engine, () => "sound");
    audition.play(gain(-1));
    audition.stop();
    await finish();
    expect(log).toEqual(["pause"]);
    audition.play(gain(-2));
    await finish();
    expect(log).toEqual(["pause", "play"]);
  });
});

const RATE = 8000;
/** A tone struck each half second over two seconds, as two channels. */
const struck = () => {
  const channel = Float32Array.from({ length: 2 * RATE }, (_, index) => {
    const into = (index % (RATE / 2)) / RATE;
    return 0.5 * Math.sin(index / 3) * Math.exp(-into * 20);
  });
  return { channels: [channel, channel.slice()], sampleRate: RATE };
};

function soundOf(several = false) {
  return createSound({
    alone: "audio('a.wav')",
    context: () => null,
    several,
    sources: () => ({ "a.wav": struck(), "b.wav": struck() }),
    tracks: { A: "audio('a.wav')", B: "audio('b.wav').crop({ at: 0, d: 1 })" },
  });
}

describe("a sound to edit, as audio.js makes it", () => {
  it("is made from its script, with where its sounds start, and plays as a player", async () => {
    const sound = soundOf();
    const audio = await sound.ready;
    expect(audio?.duration).toBe(2);
    expect(audio?.cues.length).toBeGreaterThan(0);
    expect(sound.player.duration).toBe(2);
    sound.dispose();
  });

  it("makes an edit asked as a step of its script, marked over it when an agent asked", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.guides.by("agent");
    sound.ask(
      { range: [0, 1], ranges: [[0, 1]], track: null, type: "remove" },
      "agent"
    );
    expect(sound.guides.get().length).toBeGreaterThan(0);
    const audio = await sound.edit(sound.edits.get());
    expect(audio?.duration).toBeCloseTo(1, 2);
    sound.edits.undo();
    expect((await sound.edit(sound.edits.get()))?.duration).toBe(2);
    sound.dispose();
  });

  it("plays the sound before its edits at the loudness after them, until the next edit", async () => {
    const sound = soundOf();
    await sound.ready;
    expect(await sound.compare()).toBeNull();
    sound.ask({ db: -6, range: [0, 2], track: null, type: "gain" }, "pointer");
    await sound.edit(sound.edits.get());
    const before = await sound.compare();
    expect(before?.gain).toBeCloseTo(-6, 0);
    expect(before?.audio.duration).toBe(2);
    expect(sound.edits.get()).toHaveLength(1);
    sound.ask(
      { range: [0, 1], ranges: [[0, 1]], track: null, type: "remove" },
      "pointer"
    );
    expect((await sound.edit(sound.edits.get()))?.duration).toBeCloseTo(1, 2);
    sound.dispose();
  });

  it("makes several sounds a row each, each as long as its own", async () => {
    const sound = soundOf(true);
    const audio = await sound.ready;
    expect(audio?.tracks?.map(({ name }) => name)).toEqual(["A", "B"]);
    expect(audio?.tracks?.map(({ channels }) => channels[0]?.length)).toEqual([
      2 * RATE,
      RATE,
    ]);
    sound.dispose();
  });
});
