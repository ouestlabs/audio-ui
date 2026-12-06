import { describe, expect, it } from "bun:test";
import type { WaveformEdit } from "@/components/audio-ui/waveform/core";
import { createAudition, stretchOf } from "./audio-editor.audition";

const tick = () => new Promise((resolve) => setTimeout(resolve, 1));

/** An engine that makes a script when it is told to. */
function engineOf() {
  const element = document.createElement("div");
  const made: (string | null)[] = [];
  const log: string[] = [];
  let done: (output: unknown) => void = () => undefined;
  const engine = Object.assign(element, {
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
      made.push(element.getAttribute("script"));
      return new Promise((resolve) => {
        done = resolve;
      });
    },
    time: 0,
  });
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
