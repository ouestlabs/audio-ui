import { afterEach, beforeEach, describe, expect, it, spyOn } from "bun:test";
import { loadAudio, renderScript, ScriptSound } from "@/engine/sound";
import {
  createAudition,
  createSound,
  forgetKept,
  linkOfScript,
  listened,
  readingsOf,
  scriptOfLink,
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

function soundOf(script = "audio('a.wav')") {
  return createSound({
    context: () => null,
    script,
    sources: () => ({ "a.wav": struck(), "b.wav": struck() }),
  });
}

const deleted: WaveformEdit = {
  range: [0, 1],
  ranges: [[0, 1]],
  track: null,
  type: "remove",
};

describe("a sound to edit, as audio.js makes it from its script", () => {
  it("is made from its script, with where its sounds start, and plays as a player", async () => {
    const sound = soundOf();
    const audio = await sound.ready;
    expect(audio?.duration).toBe(2);
    expect(audio?.cues.length).toBeGreaterThan(0);
    expect(sound.player.duration).toBe(2);
    sound.dispose();
  });

  it("writes an edit asked into its script as one step, named by what it did, and marked over it when an agent asked", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.guides.by("agent");
    sound.ask(deleted, "agent");
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .remove({ at: 0, d: 1, xfade: 0.01 })"
    );
    expect(sound.document.get().name).toBe("Deleted 0:01.00");
    expect(sound.guides.get().length).toBeGreaterThan(0);
    expect((await sound.run())?.duration).toBeCloseTo(1, 2);
    sound.document.history.undo();
    expect(sound.document.text()).toBe("audio('a.wav')");
    expect((await sound.run())?.duration).toBe(2);
    sound.dispose();
  });

  it("writes the list's calls as a group under the name they were asked by", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.ask(
      {
        calls: ["highpass(80)", "normalize(-14, 'lufs')"],
        label: "Clean up",
        range: [0, 2],
        track: null,
        type: "calls",
      },
      "pointer"
    );
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  // Clean up\n    .highpass(80)\n    .normalize(-14, 'lufs')"
    );
    expect(sound.document.read()).toMatchObject({
      script: { sounds: [{ chain: { groups: [{ name: "Clean up" }] } }] },
    });
    sound.dispose();
  });

  it("writes a marker put as a mark() step at the end, which audio.js carries along through the edits after it", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.mark([{ id: "marker-1", label: "Here", time: 1.5 }], {
      reason: "add",
      source: "pointer",
    });
    expect(sound.document.text()).toBe("audio('a.wav')\n  .mark(1.5, 'Here')");
    expect(sound.document.get().name).toBe("Marker added");
    // Shown at once, as the waveform gave it.
    expect(sound.markers.get()).toStrictEqual([
      { id: "marker-1", label: "Here", time: 1.5 },
    ]);
    sound.ask(deleted, "pointer");
    await sound.run();
    expect(sound.markers.get()).toStrictEqual([
      { id: "marker-1", label: "Here", time: 0.5 },
    ]);
    sound.document.history.undo();
    await sound.run();
    expect(sound.markers.get()).toStrictEqual([
      { id: "marker-1", label: "Here", time: 1.5 },
    ]);
    sound.dispose();
  });

  it("writes a marker moved or named again where its step is, or at the end where an edit comes after it, and takes its step away with it", async () => {
    const sound = soundOf();
    await sound.ready;
    const marker = { id: "marker-1", time: 1.5 };
    sound.mark([marker], { reason: "add" });
    sound.mark([{ ...marker, label: "Here", time: 1.25 }], { reason: "drag" });
    expect(sound.document.text()).toBe("audio('a.wav')\n  .mark(1.25, 'Here')");
    sound.ask(deleted, "pointer");
    await sound.run();
    sound.mark([{ ...marker, label: "Here", time: 0.75 }], { reason: "drag" });
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .remove({ at: 0, d: 1, xfade: 0.01 })\n  .mark(0.75, 'Here')"
    );
    expect(sound.document.get().name).toBe("Marker moved");
    sound.mark([], { reason: "remove" });
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .remove({ at: 0, d: 1, xfade: 0.01 })"
    );
    sound.dispose();
  });

  it("puts and takes off cues by hand, a step each, which change no sound", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.ask(
      { on: true, range: [0.2, 0.2], time: 0.2, track: null, type: "cue" },
      "pointer"
    );
    expect(sound.cues.get()).toHaveLength(1);
    expect(sound.document.text()).toBe("audio('a.wav')");
    sound.document.history.undo();
    expect(sound.cues.get()).toHaveLength(0);
    sound.dispose();
  });

  it("draws a gain line in place of the line the last step is, and takes it away with no point left", async () => {
    const sound = soundOf();
    await sound.ready;
    const line = (...points: [number, number][]): WaveformEdit => ({
      points,
      range: [0, 2],
      track: null,
      type: "gain-line",
    });
    sound.ask(line([0.5, 0]), "pointer");
    sound.ask(line([0.5, 0], [1.25, -6]), "pointer");
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .gain({ t: [0.5, 1.25], v: [0, -6] })"
    );
    expect((await sound.run())?.gainLine).toEqual([
      [0.5, 0],
      [1.25, -6],
    ]);
    sound.ask(line(), "pointer");
    expect(sound.document.text()).toBe("audio('a.wav')");
    sound.dispose();
  });

  it("is heard up to the step shown, what plays too, an edit asked written after it and heard in turn", async () => {
    const sound = soundOf(
      "audio('a.wav')\n  .remove({ at: 0, d: 0.25 })\n  .remove({ at: 0, d: 0.25 })"
    );
    expect((await sound.ready)?.duration).toBeCloseTo(1.5, 2);
    sound.document.show(0);
    expect((await sound.run())?.duration).toBeCloseTo(1.75, 2);
    expect(sound.player.duration).toBeCloseTo(1.75, 2);
    sound.ask(deleted, "pointer");
    expect(sound.document.shown()).toBe(1);
    expect((await sound.run())?.duration).toBeCloseTo(0.75, 2);
    sound.document.show(null);
    expect((await sound.run())?.duration).toBeCloseTo(0.5, 2);
    sound.dispose();
  });

  it("plays the difference a step makes alone, raised to be heard; none for a step that moves the sound in time", async () => {
    const sound = soundOf("audio('a.wav')\n  .gain(-6)\n  .stretch(1.25)");
    await sound.ready;
    const heard = await sound.difference(0);
    if ("why" in heard) {
      throw new Error(heard.why);
    }
    // The sound peaks at half scale: six dB down leaves half of it, the difference the other half, at about -12 dB.
    expect(heard.level).toBeCloseTo(-12, 0);
    expect(heard.gain).toBeCloseTo(6, 0);
    expect(heard.audio.duration).toBe(2);
    expect(sound.player.duration).toBe(2);
    expect(await sound.difference(1)).toEqual({
      why: "It moves the sound in time or pitch: no difference to hear",
    });
    // Made again, the script is what plays.
    expect((await sound.run())?.duration).toBeCloseTo(2.5, 1);
    sound.dispose();
  });

  it("inspects a step as audio.js's editor shows one whose settings are open: the sound before it, and what it does over it", async () => {
    const sound = soundOf(
      "audio('a.wav')\n  .gain(-6)\n  .gain(3)\n  .reverse()"
    );
    await sound.ready;
    const shown = () =>
      new Promise<NonNullable<ReturnType<typeof sound.inspection.get>>>(
        (resolve) => {
          const stop = sound.inspection.subscribe(() => {
            const audio = sound.inspection.get();
            if (audio) {
              stop();
              resolve(audio);
            }
          });
        }
      );
    const marked = () =>
      new Promise<void>((resolve) => {
        const stop = sound.guides.subscribe(() => {
          if (sound.guides.get().length) {
            stop();
            resolve();
          }
        });
      });
    const showing = shown();
    const marking = marked();
    sound.inspect(1);
    const before = await showing;
    await marking;
    // The sound before the second gain: half scale, 6 dB down, a quarter.
    expect(Math.max(...(before.channels[0] ?? []).map(Math.abs))).toBeCloseTo(
      0.25,
      1
    );
    expect(sound.guides.get()).toEqual([
      {
        db: expect.closeTo(-9, 0),
        from: expect.closeTo(-12, 0),
        type: "level",
      },
    ]);
    // Its setting changed, its marks follow; the sound before it stays.
    const following = marked();
    sound.document.setArgument(1, [0], -3);
    await following;
    expect(sound.guides.get()[0]).toMatchObject({ db: expect.closeTo(-15, 0) });
    expect(sound.inspection.get()).toBe(before);
    // Pointing at another step takes no marks while one is inspected.
    expect(sound.point(0)).toBe(false);
    sound.inspect(null);
    expect(sound.inspection.get()).toBeNull();
    expect(sound.guides.get()).toEqual([]);
    sound.dispose();
  });

  it("follows the step inspected as the script changes around it, and inspects none once it is gone", async () => {
    const sound = soundOf(
      "audio('a.wav')\n  .gain(-6)\n  .gain(3)\n  .reverse()"
    );
    await sound.ready;
    const { document, inspection } = sound;
    const peak = () =>
      Math.max(...(inspection.get()?.channels[0] ?? []).map(Math.abs));
    expect(inspection.step()).toBeNull();
    sound.inspect(1);
    expect(inspection.step()).toBe(1);
    await until(() => peak() > 0);
    expect(peak()).toBeCloseTo(0.25, 1);
    // The step before it taken away: the sound before it is the one opened.
    document.remove(0);
    expect(inspection.step()).toBe(0);
    await until(() => peak() > 0.4);
    expect(peak()).toBeCloseTo(0.5, 1);
    // Gone, the step that takes its place is not inspected in its turn.
    document.remove(0);
    expect(document.steps()).toHaveLength(1);
    expect(inspection.step()).toBeNull();
    expect(inspection.get()).toBeNull();
    expect(sound.guides.get()).toEqual([]);
    sound.dispose();
  });

  it("says how much of the script is made while it is, and follows a setting dragged only where it plays", async () => {
    const sound = soundOf("audio('a.wav')\n  .highpass(80)\n  .gain(-3)");
    await sound.ready;
    const told: (number | null)[] = [];
    const stop = sound.making.subscribe(() => told.push(sound.making.get()));
    expect(sound.document.setArgument(0, [0], 200).ok).toBe(true);
    await sound.run();
    stop();
    expect(told.at(0)).toBe(0);
    expect(told.at(-1)).toBeNull();
    expect(sound.making.get()).toBeNull();
    // Nothing plays: a setting dragged waits for its run, no sound takes over.
    sound.follow();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(sound.player.playing).toBe(false);
    sound.dispose();
  });

  it("plays the sound before its edits at the loudness after them, until it is made again", async () => {
    const sound = soundOf();
    await sound.ready;
    expect(await sound.compare()).toBeNull();
    sound.ask({ db: -6, range: [0, 2], track: null, type: "gain" }, "pointer");
    await sound.run();
    const before = await sound.compare();
    expect(before?.gain).toBeCloseTo(-6, 0);
    expect(before?.audio.duration).toBe(2);
    // The script stays as it is.
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .gain(-6, { at: 0, d: 2 })"
    );
    sound.ask(deleted, "pointer");
    expect((await sound.run())?.duration).toBeCloseTo(1, 2);
    sound.dispose();
  });

  it("writes no edit at a moment of the sound before its edits once one moved it, which would be another of the script's", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.ask(deleted, "pointer");
    await sound.run();
    const text = sound.document.text();
    await sound.compare();
    const late = { range: [1.5, 1.7], track: null } as const;
    for (const made of [
      sound.ask({ ...late, ranges: [[1.5, 1.7]], type: "remove" }, "pointer"),
      sound.ask({ ...late, process: "declick", type: "process" }, "pointer"),
      sound.ask(
        {
          calls: ["reverse({ at: 1.5, d: 0.2 })"],
          label: "Reversed",
          ...late,
          track: null,
          type: "calls",
        },
        "agent"
      ),
      sound.mark([{ id: "new", label: "Here", time: 1.5 }], { reason: "drag" }),
    ]) {
      expect(made).toEqual({
        error: "Leave Before to edit: the edits moved the sound",
        ok: false,
      });
    }
    expect(sound.document.text()).toBe(text);
    // What is copied is of the sound drawn.
    const clip = { ranges: [[1.5, 1.7]] as const, track: null };
    sound.copied(clip);
    // One of the whole sound names no moment.
    expect(
      sound.ask(
        {
          calls: ["highpass(80)"],
          label: "Highpass",
          range: [0, 2],
          track: null,
          type: "calls",
        },
        "agent"
      ).ok
    ).toBe(true);
    // And back after its edits, each is made.
    await sound.run();
    sound.ask(
      { at: [0], clip, range: [0, 0], track: null, type: "paste" },
      "pointer"
    );
    expect(sound.document.text()).toContain(
      "audio('a.wav').crop({ at: 1.5, d: 0.2 })"
    );
    expect(
      sound.ask(
        { db: -3, range: [0.5, 0.7], track: null, type: "gain" },
        "pointer"
      ).ok
    ).toBe(true);
    sound.dispose();
  });

  it("writes an edit of the sound before its edits where none moved it, its times the script's", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.ask({ db: -6, range: [0, 2], track: null, type: "gain" }, "pointer");
    await sound.run();
    await sound.compare();
    expect(sound.ask(deleted, "pointer")).toEqual({ ok: true });
    expect((await sound.run())?.duration).toBeCloseTo(1, 2);
    sound.dispose();
  });

  it("writes no edit where one moved the sound within its length", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.ask(
      {
        calls: ["reverse()"],
        label: "Reversed",
        range: [0, 2],
        track: null,
        type: "calls",
      },
      "pointer"
    );
    const made = await sound.run();
    expect(made?.duration).toBe(2);
    await sound.compare();
    expect(sound.ask(deleted, "pointer").ok).toBe(false);
    sound.dispose();
  });

  it("plays the script again where it is asked as the sound before its edits is still being made", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.ask(deleted, "pointer");
    await sound.run();
    const comparing = sound.compare();
    const made = sound.run();
    expect((await comparing)?.audio.duration).toBeUndefined();
    expect((await made)?.duration).toBeCloseTo(1, 2);
    expect(sound.player.duration).toBeCloseTo(1, 2);
    sound.dispose();
  });

  it("plays the sound before its edits at the loudness of the script's, a step's difference heard before it or not", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.ask({ db: -6, range: [0, 2], track: null, type: "gain" }, "pointer");
    await sound.run();
    const straight = (await sound.compare())?.gain;
    expect(straight).toBeCloseTo(-6, 0);
    await sound.run();
    expect(await sound.difference(0)).toMatchObject({
      gain: expect.closeTo(6, 0),
    });
    expect((await sound.compare())?.gain).toBe(straight as number);
    sound.dispose();
  });

  it("says what it plays, and what was asked last to from the moment it is", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.ask({ db: -6, range: [0, 2], track: null, type: "gain" }, "pointer");
    await sound.run();
    const { hearing } = sound;
    const told: string[] = [];
    hearing.subscribe(() => {
      told.push(`${hearing.asked()} asked, ${hearing.get().kind} heard`);
    });
    await sound.compare();
    expect(hearing.get()).toMatchObject({ gain: expect.closeTo(-6, 0) });
    await sound.difference(0);
    expect(hearing.get()).toMatchObject({ index: 0, kind: "difference" });
    await sound.run();
    expect(told).toEqual([
      "before asked, script heard",
      "before asked, before heard",
      "0 asked, before heard",
      "0 asked, difference heard",
      "script asked, difference heard",
      "script asked, script heard",
    ]);
    sound.dispose();
  });

  it("holds the sound its script made last, whatever plays, told of each", async () => {
    const sound = soundOf();
    const { hearing } = sound;
    const held: (number | undefined)[] = [];
    hearing.subscribe(() => {
      const seconds = hearing.made()?.duration;
      held.push(seconds && Math.round(seconds));
    });
    expect(hearing.made()?.duration).toBeUndefined();
    await sound.ready;
    expect(held).toEqual([2]);
    sound.ask(deleted, "pointer");
    await sound.run();
    expect(held).toEqual([2, 1]);
    expect((await sound.compare())?.audio.duration).toBe(2);
    expect(hearing.made()?.duration).toBeCloseTo(1, 2);
    sound.dispose();
  });

  it("asks no more for what it could not make, what plays going on", async () => {
    const sound = soundOf("audio('a.wav')\n  .gain(-6)\n  .gain(0)");
    await sound.ready;
    sound.document.setArgument(0, [0], -3);
    await sound.run();
    await sound.compare();
    const { hearing } = sound;
    expect(await sound.difference(1)).toEqual({
      why: "It changes nothing here",
    });
    expect([hearing.asked(), hearing.get().kind]).toEqual(["before", "before"]);
    // Asked, then another: the last plays, and the first has nothing to say.
    const alone = sound.difference(0);
    const before = sound.compare();
    expect(await alone).toEqual({ why: "" });
    expect((await before)?.audio.duration).toBe(2);
    expect([hearing.asked(), hearing.get().kind]).toEqual(["before", "before"]);
    sound.dispose();
  });

  it("makes several sounds, a const each, a row each as long as its own, and writes an edit into the one edited", async () => {
    const sound = soundOf(
      "const a = audio('a.wav')\nconst b = audio('b.wav').crop({ at: 0, d: 1 })"
    );
    const audio = await sound.ready;
    expect(audio?.tracks?.map(({ name }) => name)).toEqual(["a", "b"]);
    expect(audio?.tracks?.map(({ channels }) => channels[0]?.length)).toEqual([
      2 * RATE,
      RATE,
    ]);
    sound.ask({ db: -3, range: [0, 1], track: "a", type: "gain" }, "pointer");
    expect(sound.document.text()).toBe(
      "const a = audio('a.wav')\n  .gain(-3, { at: 0, d: 1 })\nconst b = audio('b.wav').crop({ at: 0, d: 1 })"
    );
    // A marker of a row is a step of its sound.
    sound.mark([{ id: "marker-1", time: 0.5, track: "b" }], { reason: "add" });
    expect(sound.document.text()).toBe(
      "const a = audio('a.wav')\n  .gain(-3, { at: 0, d: 1 })\nconst b = audio('b.wav').crop({ at: 0, d: 1 })\n  .mark(0.5)"
    );
    await sound.run();
    expect(sound.markers.get()).toStrictEqual([
      { id: "b/marker-1", time: 0.5, track: "b" },
    ]);
    sound.dispose();
  });

  it("marks what the step pointed at sets over the sound, and takes the marks off with none", async () => {
    const sound = soundOf("audio('a.wav')\n  .gain(-3, { at: 0.5, d: 1 })");
    await sound.ready;
    expect(sound.point(0)).toBe(true);
    expect(sound.guides.get()).toStrictEqual([
      { label: "Gain", range: [0.5, 1.5], type: "range" },
    ]);
    expect(sound.point(3)).toBe(false);
    expect(sound.guides.get()).toStrictEqual([]);
    sound.dispose();
  });

  it("gives back what was selected when a step was taken at its undo, and what was selected then at its redo", async () => {
    let selected: unknown = [0, 1];
    const sound = createSound({
      context: () => null,
      script: "audio('a.wav')",
      selection: {
        get: () => selected,
        set: (next) => {
          selected = next;
        },
      },
      sources: () => ({ "a.wav": struck() }),
    });
    await sound.ready;
    sound.ask(deleted, "pointer");
    selected = null;
    sound.document.history.undo();
    expect(selected).toEqual([0, 1]);
    sound.document.history.redo();
    expect(selected).toBeNull();
    sound.dispose();
  });
});

/** Waits a few ticks at most for `done`. */
const until = async (done: () => boolean, turns = 50): Promise<void> => {
  if (!done() && turns > 0) {
    await tick();
    await until(done, turns - 1);
  }
};

describe("what plays while the sound is held by hand", () => {
  const held = { band: null, track: null };
  /** A sound that says it plays, with no context to play on. */
  const playing = async () => {
    let on = false;
    const told = (self: EventTarget, next: boolean) => {
      on = next;
      self.dispatchEvent(new Event(next ? "play" : "pause"));
    };
    const { prototype } = ScriptSound;
    const real = Object.getOwnPropertyDescriptor(prototype, "playing");
    Object.defineProperty(prototype, "playing", {
      configurable: true,
      get: () => on,
    });
    const spies = [
      spyOn(prototype, "pause").mockImplementation(function (
        this: ScriptSound
      ) {
        told(this, false);
      }),
      spyOn(prototype, "play").mockImplementation(function (this: ScriptSound) {
        told(this, true);
        return Promise.resolve();
      }),
    ];
    const sound = soundOf();
    await sound.ready;
    sound.player.play();
    return {
      restore: () => {
        for (const spy of spies) {
          spy.mockRestore();
        }
        Object.defineProperty(prototype, "playing", real ?? {});
        sound.dispose();
      },
      sound,
    };
  };

  it("waits, and goes on once it is let go", async () => {
    const { restore, sound } = await playing();
    sound.scrub(1, held);
    expect(sound.player.playing).toBe(false);
    sound.scrub(1.5, held);
    sound.scrub(null, held);
    expect(sound.player.playing).toBe(true);
    restore();
  });

  it("played then paused meanwhile, stays paused once it is let go", async () => {
    const { restore, sound } = await playing();
    sound.scrub(1, held);
    sound.player.play();
    sound.player.pause();
    sound.scrub(null, held);
    expect(sound.player.playing).toBe(false);
    restore();
  });

  it("played meanwhile, plays on once it is let go", async () => {
    const { restore, sound } = await playing();
    sound.scrub(1, held);
    sound.player.play();
    sound.scrub(null, held);
    expect(sound.player.playing).toBe(true);
    restore();
  });
});

describe("the sounds an editor opens and the files it keeps", () => {
  it("opens another sound as one step, undo bringing back the sound before, its edits and its cues", async () => {
    const sound = createSound({
      context: () => null,
      name: "a.wav",
      script: "audio('a.wav')",
      sources: () => ({ "a.wav": struck() }),
    });
    await sound.ready;
    sound.ask(deleted, "pointer");
    sound.ask(
      { on: true, range: [0.2, 0.2], time: 0.2, track: null, type: "cue" },
      "pointer"
    );
    const tone = "audio(1).osc({ freq: 440 })";
    sound.open({ name: "Tone", script: tone });
    expect(sound.document.text()).toBe(tone);
    expect(sound.document.get().name).toBe("Open Tone");
    expect(sound.opened.get()).toStrictEqual({ name: "Tone", script: tone });
    expect(sound.cues.get()).toStrictEqual([]);
    expect((await sound.run())?.duration).toBe(1);
    sound.document.history.undo();
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .remove({ at: 0, d: 1, xfade: 0.01 })"
    );
    expect(sound.opened.get().name).toBe("a.wav");
    expect(sound.cues.get()).toHaveLength(1);
    sound.dispose();
  });

  it("keeps a file opened by name for the session, beside one of the same name", async () => {
    const sound = soundOf();
    await sound.ready;
    const second = Float32Array.from({ length: RATE }, () => 0.25);
    sound.open({
      file: {
        name: "a.wav",
        samples: { channels: [second], sampleRate: RATE },
      },
      name: "a.wav",
    });
    expect(sound.document.text()).toBe("audio('a-2.wav')");
    expect((await sound.run())?.duration).toBe(1);
    sound.open({ name: "Untitled", script: "audio(0)" });
    sound.document.history.undo();
    // Opened again by undo, the file is still there.
    expect((await sound.run())?.duration).toBe(1);
    sound.dispose();
  });

  it("puts a file pasted from outside in at its place, decoded on the page's context and kept by name", async () => {
    const pasted = struck();
    const page = {
      decodeAudioData: () =>
        Promise.resolve({
          getChannelData: (channel: number) => pasted.channels[channel],
          numberOfChannels: 2,
        }),
      sampleRate: RATE,
    } as unknown as AudioContext;
    const fetched = globalThis.fetch;
    globalThis.fetch = (() =>
      Promise.resolve(
        new Response(new Uint8Array(4))
      )) as unknown as typeof fetch;
    try {
      const sound = createSound({
        context: () => page,
        script: "audio('a.wav')",
        sources: () => ({ "a.wav": struck() }),
      });
      await sound.ready;
      sound.ask(
        {
          name: "kick.wav",
          range: [1, 1],
          source: "blob:x",
          track: null,
          type: "insert",
        },
        "pointer"
      );
      await until(() => sound.document.text() !== "audio('a.wav')");
      expect(sound.document.text()).toBe(
        "audio('a.wav')\n  .insert(audio('kick.wav'), { at: 1 })"
      );
      expect((await sound.run())?.duration).toBe(4);
      sound.dispose();
    } finally {
      globalThis.fetch = fetched;
    }
  });
});

describe("the tracks and the takes of a sound to edit", () => {
  /** Half a second of one level, from `at`, into `track`. */
  const pass = (at: number, level: number, track: string | null = null) => ({
    at,
    channels: [Float32Array.from({ length: RATE / 2 }, () => level)],
    rate: RATE,
    track,
  });

  it("writes a take over its place, and another of the same place beside it, heard, the first turned off", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.take(pass(0.5, 0.1));
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .write(audio('take-1.wav'), { at: 0.5 })"
    );
    expect(sound.document.get().name).toBe("Recorded 0:00.50");
    const first = await sound.run();
    expect(first?.duration).toBe(2);
    expect(first?.channels[0]?.[Math.round(0.75 * RATE)]).toBeCloseTo(0.1, 5);
    sound.ask({ db: -6, range: [0, 2], track: null, type: "gain" }, "pointer");
    sound.take(pass(0.5, 0.2));
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  // .write(audio('take-1.wav'), { at: 0.5 })\n  .write(audio('take-2.wav'), { at: 0.5 })\n  .gain(-6, { at: 0, d: 2 })"
    );
    // A take past the end makes the sound longer.
    sound.take(pass(2.5, 0.3));
    expect((await sound.run())?.duration).toBe(3);
    sound.document.history.undo();
    sound.document.history.undo();
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .write(audio('take-1.wav'), { at: 0.5 })\n  .gain(-6, { at: 0, d: 2 })"
    );
    sound.dispose();
  });

  it("carries a stretch into a new track under the last, the sound alone named first, silence left where it was", async () => {
    const sound = createSound({
      context: () => null,
      name: "a.wav",
      script: "audio('a.wav')",
      sources: () => ({ "a.wav": struck() }),
    });
    await sound.ready;
    sound.ask(
      {
        copy: false,
        into: null,
        over: true,
        range: [0.5, 1],
        to: 0.5,
        track: null,
        type: "move",
      },
      "pointer"
    );
    expect(sound.document.text()).toBe(
      "const a = audio('a.wav')\n  .gain(-Infinity, { at: 0.5, d: 0.5 })\nconst track = audio('a.wav')\n  .crop({ at: 0.5, d: 0.5 })\n  .pad(0.5, 0)"
    );
    const audio = await sound.run();
    expect(audio?.tracks?.map(({ name }) => name)).toEqual(["a", "track"]);
    expect(audio?.tracks?.map(({ channels }) => channels[0]?.length)).toEqual([
      2 * RATE,
      RATE,
    ]);
    // A take goes into the track the stretch went to.
    sound.take(pass(0, 0.1, "track"));
    expect(sound.document.text()).toContain(
      "\n  .write(audio('take-1.wav'), { at: 0 })"
    );
    sound.document.history.undo();
    sound.document.history.undo();
    expect(sound.document.text()).toBe("audio('a.wav')");
    sound.dispose();
  });

  it("carries a stretch into another track over what is there, a copy leaving it where it was", async () => {
    const sound = soundOf("const a = audio('a.wav')\nconst b = audio('b.wav')");
    await sound.ready;
    sound.ask(
      {
        copy: true,
        into: "b",
        over: true,
        range: [0, 0.5],
        to: 1,
        track: "a",
        type: "move",
      },
      "pointer"
    );
    expect(sound.document.text()).toBe(
      "const a = audio('a.wav')\nconst b = audio('b.wav')\n  .write(audio('a.wav').crop({ at: 0, d: 0.5 }), { at: 1 })"
    );
    sound.dispose();
  });

  it("makes an edit through several tracks in each, one step", async () => {
    const sound = soundOf("const a = audio('a.wav')\nconst b = audio('b.wav')");
    await sound.ready;
    sound.ask(
      { across: ["a", "b"], db: -3, range: [0, 1], track: "a", type: "gain" },
      "pointer"
    );
    expect(sound.document.text()).toBe(
      "const a = audio('a.wav')\n  .gain(-3, { at: 0, d: 1 })\nconst b = audio('b.wav')\n  .gain(-3, { at: 0, d: 1 })"
    );
    sound.document.history.undo();
    expect(sound.document.text()).toBe(
      "const a = audio('a.wav')\nconst b = audio('b.wav')"
    );
    sound.dispose();
  });
});

describe("a take from the microphone", () => {
  const { mediaDevices } = navigator;
  const { AudioWorkletNode: WorkletNode } = globalThis;
  /** What the browser was asked: each answer given by hand, and whether the microphone it gave is open. */
  let asked: { give: () => void; open: boolean; refuse: () => void }[] = [];
  /** What each microphone opened is heard by. */
  let ports: {
    onmessage?: ((event: unknown) => void) | null;
    postMessage: (told: unknown) => void;
  }[] = [];
  /** What each of their processors was told. */
  let told: unknown[] = [];
  /** A worklet's node, which hears a microphone. */
  class Tap {
    connect = (next: unknown) => next;
    disconnect = () => undefined;
    port = { postMessage: (message: unknown) => told.push(message) };
    constructor() {
      ports.push(this.port);
    }
  }
  const wire = () => ({
    connect: (next: unknown) => next,
    disconnect: () => undefined,
    gain: { value: 1 },
  });
  const page = {
    audioWorklet: { addModule: () => Promise.resolve() },
    createGain: wire,
    createMediaStreamSource: wire,
    resume: () => Promise.resolve(),
    sampleRate: RATE,
  };

  beforeEach(() => {
    asked = [];
    ports = [];
    told = [];
    const getUserMedia = () =>
      new Promise((resolve, reject) => {
        const one = {
          give: () => {
            one.open = true;
            const stop = () => {
              one.open = false;
            };
            const getSettings = () => ({ latency: 0.02 });
            resolve({ getTracks: () => [{ getSettings, stop }] });
          },
          open: false,
          refuse: () => reject(new Error("Not allowed")),
        };
        asked.push(one);
      });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
    Object.assign(globalThis, { AudioWorkletNode: Tap });
  });
  afterEach(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: mediaDevices,
    });
    Object.assign(globalThis, { AudioWorkletNode: WorkletNode });
  });

  /** A sound of 2 seconds made, on a page with a microphone, that plays nothing. */
  const opened = async (context: object = page) => {
    const sound = createSound({
      context: () => context as AudioContext,
      script: "audio('a.wav')",
      sources: () => ({ "a.wav": struck() }),
    });
    await sound.ready;
    const play = spyOn(sound.player, "play").mockImplementation(
      () => undefined
    );
    return { play, sound };
  };
  /** Every answer the browser waits for, given: the microphones open then. */
  const given = async () => {
    for (const { give } of asked) {
      give();
    }
    await tick();
    return asked.filter(({ open }) => open).length;
  };

  it("is written where it began, the sound played beside it, and the microphone closes", async () => {
    const { play, sound } = await opened();
    sound.player.time = 0.5;
    const started = sound.record();
    expect(await given()).toBe(1);
    await started;
    expect(play).toHaveBeenCalledTimes(1);
    ports[0]?.onmessage?.({ data: [new Float32Array(RATE / 2).fill(0.1)] });
    await sound.record();
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .write(audio('take-1.wav'), { at: 0.5 })"
    );
    expect(asked.map(({ open }) => open)).toEqual([false]);
    sound.dispose();
  });

  it("begins with what was heard at its place, less what came while the sound started and by the latencies", async () => {
    // The speakers play now what was sent to them at 10.25.
    const { sound } = await opened({
      ...page,
      getOutputTimestamp: () => ({
        contextTime: 10.25,
        performanceTime: performance.now(),
      }),
      outputLatency: 0.03,
    });
    const { player, recorder } = sound;
    player.time = 0.5;
    const started = sound.record();
    await given();
    await started;
    const hear = (from: number, seconds: number) =>
      ports[0]?.onmessage?.({
        data: [
          Float32Array.from(
            { length: seconds * RATE },
            (_, index) => from + index / RATE
          ),
        ],
      });
    const frame = () => new Promise(requestAnimationFrame);
    // The first sample came at 10; the sound is not heard yet: nothing is left out.
    ports[0]?.onmessage?.({ data: 10 });
    hear(0, 0.1);
    await frame();
    expect(recorder.get()?.length).toBeCloseTo(0.1 * RATE, 0);
    // Heard 0.1 s past its place, it left for the speakers at 10.15 and came back at 10.2: 0.2 s after the first sample.
    Object.defineProperties(player, {
      playing: { get: () => true },
      time: { get: () => 0.6 },
    });
    await frame();
    hear(0.1, 0.9);
    await frame();
    await frame();
    const take = recorder.get();
    expect(take?.at).toBe(0.5);
    expect((take?.length ?? 0) / RATE).toBeCloseTo(0.8, 2);
    expect(take?.channels[0]?.[0]).toBeCloseTo(0.2, 2);
    await sound.record();
    expect(sound.document.text()).toBe(
      "audio('a.wav')\n  .write(audio('take-1.wav'), { at: 0.5 })"
    );
    sound.dispose();
  });

  it("ends its processor as the take stops, which would keep its node for good", async () => {
    const { sound } = await opened();
    const started = sound.record();
    await given();
    await started;
    expect(told).toEqual([]);
    await sound.record();
    expect(told).toEqual(["close"]);
    sound.dispose();
  });

  it("says it starts while the browser asks, then that it records, and once more that it does nothing", async () => {
    const { sound } = await opened();
    const { recorder } = sound;
    const phases = [recorder.phase()];
    recorder.subscribe(() => {
      if (phases.at(-1) !== recorder.phase()) {
        phases.push(recorder.phase());
      }
    });
    const started = sound.record();
    expect(phases).toEqual(["idle", "starting"]);
    await given();
    await started;
    await sound.record();
    expect(phases).toEqual(["idle", "starting", "recording", "idle"]);
    sound.dispose();
  });

  it("begins where the playhead is as the microphone opens, not where it was as it was asked for", async () => {
    const { sound } = await opened();
    sound.player.time = 0.5;
    const started = sound.record();
    sound.player.time = 1.25;
    await given();
    await started;
    expect(sound.recorder.get()?.at).toBe(1.25);
    sound.dispose();
  });

  it("asked for again while the browser asks, is given up: the microphone that comes closes at once", async () => {
    const { play, sound } = await opened();
    const presses = [sound.record(), sound.record()];
    expect(await given()).toBe(0);
    await Promise.all(presses);
    expect(sound.recorder.get()).toBeNull();
    expect(play).not.toHaveBeenCalled();
    sound.dispose();
  });

  it("given up then refused, says nothing: no one waits for it", async () => {
    const { sound } = await opened();
    const said: unknown[] = [];
    const presses = [sound.record(), sound.record()].map((press) =>
      press.catch((error) => said.push(error))
    );
    for (const { refuse } of asked) {
      refuse();
    }
    await Promise.all(presses);
    expect(said).toEqual([]);
    sound.dispose();
  });

  it("asked for as the sound is let go of, closes as it comes", async () => {
    const { sound } = await opened();
    const started = sound.record();
    sound.dispose();
    expect(await given()).toBe(0);
    await started;
  });

  it("refused, says why, and can be asked for again", async () => {
    const { sound } = await opened();
    const refused = sound.record().catch(String);
    asked[0]?.refuse();
    expect(await refused).toBe("Error: Not allowed");
    const started = sound.record();
    asked[1]?.give();
    await started;
    expect(sound.recorder.get()).not.toBeNull();
    sound.dispose();
  });

  it("closes the microphone where the page cannot take from it", async () => {
    const { sound: silent } = await opened({
      ...page,
      resume: () => Promise.reject(new Error("Closed")),
    });
    const { sound: bare } = await opened({ ...page, audioWorklet: undefined });
    const refused = [silent, bare].map((each) => each.record().catch(String));
    expect(await given()).toBe(0);
    expect(await Promise.all(refused)).toEqual([
      "Error: Closed",
      "Error: This page cannot record: it has no audio worklets.",
    ]);
    silent.dispose();
    bare.dispose();
  });
});

describe("readingsOf", () => {
  const sine = (level: number) =>
    Float32Array.from(
      { length: RATE },
      (_, index) => level * Math.sin((2 * Math.PI * 1000 * index) / RATE)
    );

  it("reads the levels of a sine: its peak and where, its RMS 3 dB under it", () => {
    const tone = sine(0.5);
    tone[RATE / 2] = 0.9;
    const read = readingsOf([tone], RATE);
    expect(read.peak).toBeCloseTo(20 * Math.log10(0.9), 3);
    expect(read.peakAt).toBe(0.5);
    expect(read.rms).toBeCloseTo(20 * Math.log10(0.5) - 3.01, 1);
    expect(read.crest).toBeCloseTo(read.peak - read.rms, 6);
    expect(read.levels).toHaveLength(1);
    expect(read.correlation).toBeNull();
    expect(read.balance).toBeNull();
    expect(read.summed).toBeNull();
    expect(Number.isFinite(read.loudness)).toBe(true);
  });

  it("reads how two channels sound together", () => {
    const tone = sine(0.5);
    const same = readingsOf([tone, tone], RATE);
    expect(same.correlation).toBeCloseTo(1, 6);
    expect(same.balance).toBeCloseTo(0, 6);
    expect(same.summed).toBeCloseTo(0, 6);
    const inverted = readingsOf([tone, tone.map((sample) => -sample)], RATE);
    expect(inverted.correlation).toBeCloseTo(-1, 6);
    expect(inverted.summed).toBe(Number.NEGATIVE_INFINITY);
    const quieter = readingsOf([tone, sine(0.25)], RATE);
    expect(quieter.balance).toBeCloseTo(6.02, 1);
  });

  it("reads silence as silence", () => {
    const read = readingsOf(
      [new Float32Array(RATE), new Float32Array(RATE)],
      RATE
    );
    expect(read.peak).toBe(Number.NEGATIVE_INFINITY);
    expect(read.rms).toBe(Number.NEGATIVE_INFINITY);
    expect(read.correlation).toBe(0);
    expect(read.summed).toBe(0);
  });
});

describe("listened", () => {
  it("finds the same pauses and cues in the blocks audio.js measured as in the samples", async () => {
    const rate = 8000;
    // Three notes, a pause between each, and a stretch so quiet it is a pause too.
    const samples = Float32Array.from({ length: 4 * rate }, (_, index) => {
      const time = index / rate;
      const note = [0.2, 1.4, 2.6].find((at) => time >= at && time < at + 0.6);
      return note === undefined
        ? 0.0001 * Math.sin(index)
        : 0.6 * Math.exp(-(time - note) * 6) * Math.sin(index / 3);
    });
    const output = await renderScript("audio('notes.wav').gain(-3)", {
      "notes.wav": { channels: [samples, samples.slice()], sampleRate: rate },
    });
    const { channels, length, levels } = output;
    const fromBlocks = listened(channels, rate, length, levels);
    const fromSamples = listened(channels, rate, length);
    expect(fromBlocks.pauses).toEqual(fromSamples.pauses);
    expect(fromBlocks.cues).toEqual(fromSamples.cues);
    expect(fromBlocks.pauses.length).toBeGreaterThan(1);
  });
});

describe("kept between visits", () => {
  const visit = (keepAs: string) =>
    createSound({
      context: () => null,
      keepAs,
      name: "a.wav",
      script: "audio('a.wav')",
      sources: () => ({ "a.wav": struck() }),
    });
  /** A file kept is written a moment after it is opened. */
  const written = () => new Promise((resolve) => setTimeout(resolve, 20));

  it("opens as the last visit left it: its script, the sound opened and the files it opens, undo going no further back", async () => {
    const first = visit("visits-left");
    await first.ready;
    first.open(
      { file: { name: "voice.wav", samples: struck() }, name: "voice.wav" },
      "agent"
    );
    first.document.write("audio('voice.wav')\n  .gain(-3)", {
      name: "Gain",
      source: "agent",
    });
    await written();
    await first.run();
    first.dispose();

    const second = visit("visits-left");
    expect(second.document.text()).toBe("audio('voice.wav')\n  .gain(-3)");
    expect(second.opened.get()).toEqual({
      name: "voice.wav",
      script: "audio('voice.wav')",
    });
    expect(second.document.history.canUndo()).toBe(false);
    const audio = await second.ready;
    expect(second.files()).toContain("voice.wav");
    expect(audio?.duration).toBe(2);
    second.dispose();
  });

  it("lets go of a file the script and the sound opened no longer open", async () => {
    const first = visit("visits-let-go");
    await first.ready;
    first.open(
      { file: { name: "voice.wav", samples: struck() }, name: "voice.wav" },
      "agent"
    );
    await written();
    first.open({ name: "Silence", script: "audio(1)" }, "agent");
    first.dispose();

    const second = visit("visits-let-go");
    await second.ready;
    expect(second.files()).not.toContain("voice.wav");
    second.dispose();
    const audio = await loadAudio();
    expect(
      await audio.store("audio-ui-audio-editor-visits-let-go").keys()
    ).toEqual([]);
  });

  const keyOf = (name: string) => `audio-ui-audio-editor:${name}`;
  /** What a visit left in the page's storage. */
  const leftBy = (name: string) =>
    JSON.parse(localStorage.getItem(keyOf(name)) ?? "null");
  /** Leaves `script` as a page that froze as it made it does, `ago` milliseconds after it last said it was. */
  const freezeOn = (name: string, script: string, ago = 10_000) =>
    localStorage.setItem(
      keyOf(name),
      JSON.stringify({
        ...leftBy(name),
        making: { at: Date.now() - ago, script },
        script,
      })
    );

  it("opens on the last sound made where what was left was not, then makes that, one change to undo", async () => {
    const first = visit("visits-unmade");
    await first.ready;
    first.open(
      { file: { name: "voice.wav", samples: struck() }, name: "voice.wav" },
      "agent"
    );
    await written();
    const left = "audio('voice.wav')\n  .gain(-3)";
    first.document.write(left, { name: "Gain", source: "agent" });
    first.dispose();

    const second = visit("visits-unmade");
    expect(second.frozen).toBe(false);
    expect(second.document.text()).toBe("audio('a.wav')");
    expect(second.document.history.canUndo()).toBe(false);
    // Left again before it is made, none of it is lost.
    expect(leftBy("visits-unmade").script).toBe(left);
    expect((await second.ready)?.duration).toBe(2);
    await tick();
    expect(second.document.text()).toBe(left);
    expect(second.opened.get().name).toBe("voice.wav");
    expect((await second.run())?.duration).toBe(2);
    second.document.history.undo();
    expect(second.document.text()).toBe("audio('a.wav')");
    expect(second.document.history.canUndo()).toBe(false);
    second.dispose();
  });

  it("leaves what was left to a redo where another change was made meanwhile", async () => {
    const first = visit("visits-changed");
    await first.ready;
    const left = "audio('a.wav')\n  .gain(-3)";
    first.document.write(left, { name: "Gain", source: "agent" });
    first.dispose();
    const second = visit("visits-changed");
    const other = "audio('a.wav')\n  .gain(-1)";
    second.document.write(other, { name: "Gain", source: "agent" });
    await second.ready;
    await tick();
    expect(second.document.text()).toBe(other);
    second.dispose();
  });

  /** Runs `page` with audio.js's stores of sounds kept in `files`, each written once `writing` is done, as a browser keeps them past a visit. */
  const withFiles = async (
    files: Map<string, Float32Array[]>,
    page: () => Promise<void>,
    writing: Promise<void> = Promise.resolve()
  ) => {
    const audio = await loadAudio();
    const { store } = audio;
    audio.store = (() => ({
      delete: (key: string) => Promise.resolve(files.delete(key)),
      get: (key: string) => Promise.resolve(files.get(key) ?? null),
      keys: () => Promise.resolve([...files.keys()]),
      set: async (
        key: string,
        sound: Float32Array[] | { read: () => Promise<Float32Array[]> }
      ) => {
        await writing;
        files.set(key, "read" in sound ? await sound.read() : sound);
      },
    })) as unknown as typeof store;
    try {
      await page();
    } finally {
      audio.store = store;
    }
  };

  it("makes the sound from what its long step came to at the visit before, let go once the sound has it no more", async () => {
    const audio = await loadAudio();
    const now = performance.now.bind(performance);
    let late = 0;
    const clock = spyOn(performance, "now").mockImplementation(
      () => now() + late
    );
    // A step that takes ten seconds, by the page's clock.
    audio.op("takesLong", (input: Float32Array[], output: Float32Array[]) => {
      late += 10_000;
      for (const [index, channel] of input.entries()) {
        output[index]?.set(channel);
      }
    });
    const files = new Map<string, Float32Array[]>();
    await withFiles(files, async () => {
      const first = visit("visits-long");
      await first.ready;
      expect(files.size).toBe(0);
      const long = "audio('a.wav')\n  .takesLong()";
      first.document.write(long, { name: "Long", source: "agent" });
      await first.run();
      await written();
      first.dispose();
      const [[file, kept] = ["", []]] = files;
      expect(Object.keys(leftBy("visits-long").steps)).toEqual([file]);
      expect(kept[0]).toHaveLength(2 * RATE);

      // Half of it, to tell it from the step made again.
      files.set(
        file,
        kept.map((channel) => channel.slice(0, RATE))
      );
      const second = visit("visits-long");
      expect(second.document.text()).toBe(long);
      expect((await second.ready)?.duration).toBe(1);
      await written();
      expect([...files.keys()]).toEqual([file]);
      second.document.write("audio('a.wav')\n  .gain(-3)", {
        name: "Gain",
        source: "agent",
      });
      expect((await second.run())?.duration).toBe(2);
      await written();
      expect(files.size).toBe(0);
      expect(leftBy("visits-long").steps).toEqual({});
      second.dispose();
    });
    clock.mockRestore();
  });

  it("keeps nothing of a sound let go of as it is being kept", async () => {
    const files = new Map<string, Float32Array[]>();
    const { promise: writing, resolve: write } = Promise.withResolvers<void>();
    await withFiles(
      files,
      async () => {
        const sound = visit("visits-closed");
        await sound.ready;
        sound.open(
          { file: { name: "voice.wav", samples: struck() }, name: "voice.wav" },
          "agent"
        );
        await tick();
        sound.dispose();
        await forgetKept("visits-closed");
        write();
        await written();
      },
      writing
    );
    expect(files.size).toBe(0);
    expect(leftBy("visits-closed")).toBeNull();
  });

  it("says it is making the sound while it does, and no more once it is made or let go of", async () => {
    const first = visit("visits-making");
    const long = "audio('a.wav')\n  .gain(-3)";
    await first.ready;
    expect(leftBy("visits-making")).toMatchObject({
      made: { script: "audio('a.wav')" },
      script: "audio('a.wav')",
    });
    expect(leftBy("visits-making").making).toBeUndefined();
    first.document.write(long, { name: "Gain", source: "agent" });
    const run = first.run();
    await tick();
    expect(leftBy("visits-making").making).toMatchObject({ script: long });
    expect(leftBy("visits-making").made.script).toBe("audio('a.wav')");
    await run;
    expect(leftBy("visits-making").making).toBeUndefined();
    expect(leftBy("visits-making").made.script).toBe(long);
    first.run().catch(() => undefined);
    await tick();
    first.dispose();
    expect(leftBy("visits-making").making).toBeUndefined();
    await written();
    expect(leftBy("visits-making").making).toBeUndefined();
  });

  it("opens the sound before the one its page froze on, which redo gives back, the files it opens kept", async () => {
    const first = visit("visits-frozen");
    await first.ready;
    first.open(
      { file: { name: "voice.wav", samples: struck() }, name: "voice.wav" },
      "agent"
    );
    await written();
    first.dispose();
    freezeOn("visits-frozen", "audio('voice.wav')");

    const second = visit("visits-frozen");
    expect(second.frozen).toBe(true);
    expect(second.document.text()).toBe("audio('a.wav')");
    expect(second.opened.get().name).toBe("a.wav");
    await second.ready;
    expect(second.document.history.canUndo()).toBe(false);
    second.document.history.redo();
    expect(second.document.text()).toBe("audio('voice.wav')");
    expect(second.opened.get().name).toBe("voice.wav");
    expect((await second.run())?.duration).toBe(2);
    second.dispose();

    // Made to its end this time, it opens as it was left.
    const third = visit("visits-frozen");
    expect(third.frozen).toBe(false);
    expect(third.document.text()).toBe("audio('voice.wav')");
    third.dispose();
  });

  it("opens the sound as it was opened, then the page's own, where the page froze on what was made before", async () => {
    const first = visit("visits-frozen-again");
    await first.ready;
    first.document.write("audio('a.wav')\n  .gain(-3)", {
      name: "Gain",
      source: "agent",
    });
    await first.run();
    first.dispose();
    freezeOn("visits-frozen-again", "audio('a.wav')\n  .gain(-3)");
    const second = visit("visits-frozen-again");
    expect(second.document.text()).toBe("audio('a.wav')");
    second.dispose();

    localStorage.setItem(
      keyOf("visits-frozen-again"),
      JSON.stringify({
        making: { at: 0, script: "audio('endless.wav')" },
        opened: { name: "Endless", script: "audio('endless.wav')" },
        script: "audio('endless.wav')",
      })
    );
    const third = visit("visits-frozen-again");
    expect(third.frozen).toBe(true);
    expect(third.document.text()).toBe("audio('a.wav')");
    expect(third.opened.get().name).toBe("a.wav");
    third.dispose();
  });

  it("takes a sound another page is making for no freeze", async () => {
    const first = visit("visits-elsewhere");
    await first.ready;
    first.dispose();
    freezeOn("visits-elsewhere", "audio('a.wav')\n  .gain(-3)", 500);
    const second = visit("visits-elsewhere");
    expect(second.frozen).toBe(false);
    await second.ready;
    await tick();
    expect(second.document.text()).toBe("audio('a.wav')\n  .gain(-3)");
    second.dispose();
  });

  it("keeps nothing where it is not asked to", async () => {
    const before = localStorage.length;
    const sound = soundOf();
    await sound.ready;
    sound.dispose();
    expect(localStorage.length).toBe(before);
  });

  it("says a file it could not keep, and keeps the script all the same", async () => {
    const audio = await loadAudio();
    const { store } = audio;
    audio.store = (() => ({
      delete: () => Promise.resolve(),
      get: () => Promise.resolve(null),
      has: () => Promise.resolve(false),
      keys: () => Promise.resolve([]),
      open: () => Promise.resolve(null),
      set: () => Promise.reject(new Error("The storage is full.")),
    })) as typeof store;
    try {
      const sound = visit("visits-full");
      await sound.ready;
      sound.open(
        { file: { name: "voice.wav", samples: struck() }, name: "voice.wav" },
        "agent"
      );
      await written();
      expect(sound.unkept.get()).toEqual(["voice.wav"]);
      await sound.run();
      sound.dispose();
      expect(visit("visits-full").document.text()).toBe("audio('voice.wav')");
    } finally {
      audio.store = store;
    }
  });
});

describe("links", () => {
  it("carries a script in a link's hash, compressed, and reads it back", async () => {
    const script = `audio('chime.wav')${"\n  .gain(-1)".repeat(200)}`;
    const hash = await linkOfScript(script);
    expect(hash.startsWith("#script=")).toBe(true);
    expect(hash.length).toBeLessThan(script.length / 10);
    expect(await scriptOfLink(hash)).toBe(script);
  });

  it("opens no script from a hash that carries none, a broken one, one that does not read or too much of one", async () => {
    expect(await scriptOfLink("#the-script")).toBeNull();
    expect(await scriptOfLink("#script=not!base64")).toBeNull();
    expect(
      await scriptOfLink(await linkOfScript("audio('a.wav').gain("))
    ).toBeNull();
    // Over 64 KiB once inflated: someone else's link is read within it.
    const long = `audio(1)${"\n  .gain(-1)".repeat(8000)}`;
    expect(await scriptOfLink(await linkOfScript(long))).toBeNull();
  });

  it("makes a link of the script as it is, saying the files of one's own it leaves out", async () => {
    const sound = soundOf();
    await sound.ready;
    sound.open(
      { file: { name: "voice.wav", samples: struck() }, name: "voice.wav" },
      "agent"
    );
    const { hash, leftOut } = await sound.link();
    expect(await scriptOfLink(hash)).toBe("audio('voice.wav')");
    expect(leftOut).toEqual(["voice.wav"]);
    sound.dispose();
  });

  it("opens a link's script as one step of the history, saying the files the page has not", async () => {
    const sound = soundOf();
    await sound.ready;
    const script = "audio('a.wav').mix(audio('kick.wav'))";
    expect(await sound.openLink(await linkOfScript(script))).toEqual([
      "kick.wav",
    ]);
    expect(sound.document.text()).toBe(script);
    expect(sound.opened.get()).toEqual({ name: "a.wav", script });
    sound.document.history.undo();
    expect(sound.document.text()).toBe("audio('a.wav')");
    expect(await sound.openLink("#elsewhere")).toBeNull();
    sound.dispose();
  });
});
