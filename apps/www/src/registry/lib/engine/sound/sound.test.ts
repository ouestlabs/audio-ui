import { describe, expect, spyOn, test } from "bun:test";
import { tmpdir } from "node:os";
import { FAMILIES } from "./engine";
import { createKept, type SentStage, stagesOf } from "./kept";
import { readScript } from "./script";
import {
  differenceOf,
  loadAudio,
  plannedOf,
  renderScript,
  ScriptSound,
  soundCalls,
} from "./sound";
import { createThreads } from "./threads";

/** A name a script writes a call by. */
const CALL_NAME = /^[a-z][A-Za-z\d]*$/;

const RATE = 8000;
/** A second of a steady tone at half scale, as two channels. */
const tone = (seconds = 1) => {
  const channel = Float32Array.from(
    { length: seconds * RATE },
    (_, index) => 0.5 * Math.sin(index / 4)
  );
  return { channels: [channel, channel.slice()], sampleRate: RATE };
};
const peakOf = (samples: Float32Array, from: number, to: number) =>
  samples
    .subarray(from, to)
    .reduce((most, value) => Math.max(most, Math.abs(value)), 0);

/** Gives audio.js a recipe, `name`, that plans a sound half as loud, once `ready`. */
const halving = async (
  name: string,
  ready: Promise<void> = Promise.resolve()
) => {
  const audio = await loadAudio();
  audio.recipe(name, async () => {
    await ready;
    return { stages: [{ args: [-20 * Math.log10(2)], op: "gain", why: "" }] };
  });
};

/** `render` with every step made on the page, as where it loads another package into audio.js than a Worker's would. */
const onPage = async <Made>(render: () => Promise<Made>) => {
  const audio = await loadAudio();
  const { import: load } = audio;
  audio.import = (spec) => load(spec);
  try {
    return await render();
  } finally {
    audio.import = load;
  }
};

/** A fifth of a second cut at half scale, as a recording made too loud: its repair is slow. */
const clipped = () => ({
  channels: [
    Float32Array.from({ length: RATE / 5 }, (_, index) =>
      Math.max(-0.5, Math.min(0.5, Math.sin(index / 20)))
    ),
  ],
  sampleRate: RATE,
});

describe("renderScript", () => {
  test("makes a sound a script opens by name, with its edits", async () => {
    const output = await renderScript(
      "audio('tone.wav').gain(-6, { at: 0.5, d: 0.5 }).crop({ at: 0.25, d: 0.5 })",
      { "tone.wav": tone() }
    );
    expect(output.sampleRate).toBe(RATE);
    expect(output.length).toBe(RATE / 2);
    const [left = new Float32Array()] = output.channels;
    expect(peakOf(left, 0, RATE / 4 - 10)).toBeCloseTo(0.5, 1);
    expect(peakOf(left, RATE / 4 + 10, RATE / 2)).toBeCloseTo(0.25, 1);
  });

  test("makes none of a step turned off, its call commented out", async () => {
    const output = await renderScript(
      "audio('tone.wav')\n  // .gain(-200)\n  .crop({ at: 0, d: 0.5 }) /* .gain(-200) */",
      { "tone.wav": tone() }
    );
    expect(output.length).toBe(RATE / 2);
    expect(
      peakOf(output.channels[0] ?? new Float32Array(), 0, RATE / 2)
    ).toBeCloseTo(0.5, 1);
  });

  test("hears several sounds together, as long as the longest", async () => {
    const output = await renderScript(
      "const a = audio('one.wav')\nconst b = audio('two.wav')",
      { "one.wav": tone(1), "two.wav": tone(2) }
    );
    expect(output.length).toBe(2 * RATE);
    expect(peakOf(output.channels[0] ?? new Float32Array(), 0, RATE)).toBe(1);
  });

  test("makes audio.js's generators on seconds of silence, and an empty sound of no seconds", async () => {
    const scripts = [
      "audio(2).osc({ freq: 440 })",
      "audio(3).noise({ color: 'pink' })",
      "audio(5).chirp()",
      "audio(2).pluck({ freq: 220 })",
      "audio(3).modal({ freq: 440 })",
      "audio(0.6).kick()",
      "audio(0.6).sfx({ preset: 'coin' })",
      "audio(4).rhythm({ bpm: 120 })",
    ];
    const outputs = await Promise.all(
      scripts.map((script) => renderScript(script))
    );
    for (const [index, output] of outputs.entries()) {
      const script = scripts[index] ?? "";
      const seconds = Number(script.slice(6, script.indexOf(")")));
      expect(output.length / output.sampleRate).toBeCloseTo(seconds, 2);
      const [first = new Float32Array()] = output.channels;
      expect(peakOf(first, 0, first.length)).toBeGreaterThan(0.1);
    }
    expect((await renderScript("audio(0)")).length).toBe(0);
  });

  test("gives where each mark() step marks once the steps after it are made, a stretch too", async () => {
    const output = await renderScript(
      "audio('tone.wav').mark(0.75, 'Here').mark({ at: 0.5, d: 0.25 }).remove({ at: 0, d: 0.25 })",
      { "tone.wav": tone() }
    );
    expect(output.markers).toEqual([{ label: "Here", time: 0.5 }]);
    expect(output.regions).toEqual([{ at: 0.25, duration: 0.25, label: "" }]);
    // A moment the steps after it take away is marked no more.
    const gone = await renderScript(
      "audio('tone.wav').mark(0.1).remove({ at: 0, d: 0.25 })",
      { "tone.wav": tone() }
    );
    expect(gone.markers).toEqual([]);
  });

  test("gives audio.js each family of its processors by an import a bundle follows, its neural ones left to the page", async () => {
    const audio = await loadAudio();
    const left = [...new Set(Object.values(audio.plugins))].filter(
      (spec) => !(spec in FAMILIES || spec.startsWith("@audio/neural-"))
    );
    expect(left).toEqual([]);
    const output = await renderScript(
      "audio('tone.wav').compressor().declip().freeverb()",
      { "tone.wav": tone() }
    );
    expect(output.length).toBeGreaterThanOrEqual(RATE);
  });

  test("keeps what a step made with the block stats measured as it rendered, the ones audio.js measures of its samples", async () => {
    const module = await import("audio");
    const { default: audio } = module;
    const kept = createKept(module, createThreads().wait);
    const root = audio.from(tone(3).channels, { sampleRate: RATE });
    kept.name(root, "tone.wav");
    const made = await kept.make(
      audio.from(root).gain(-6).highpass(200),
      [],
      () => true
    );
    const measured = audio.from(made?.channels ?? [], { sampleRate: RATE });
    expect(made?.sound.stats).toEqual(measured.stats);
  });

  test("opens a file measured a part at a time, as audio.js measures it whole", async () => {
    const module = await import("audio");
    const { default: audio } = module;
    // Twenty seconds: several parts of the file, measured a turn apart.
    const { channels } = tone(20);
    const root = await createKept(module, createThreads().wait).open(
      channels,
      RATE
    );
    expect(root.length).toBe(20 * RATE);
    expect(root.stats).toEqual(
      audio.from(channels, { sampleRate: RATE }).stats
    );
    const output = await renderScript("audio('tone.wav')", {
      "tone.wav": tone(20),
    });
    expect(output.levels?.blocks.peaks.length).toBe(
      Math.ceil((20 * RATE) / 1024)
    );
  });

  test("says the loudest sample of each block, across the channels, as audio.js measured it", async () => {
    const output = await renderScript("audio('tone.wav').gain(-6)", {
      "tone.wav": tone(3),
    });
    const { peaks, size } = output.levels?.blocks ?? { peaks: [], size: 0 };
    expect(size).toBe(1024);
    expect(peaks.length).toBe(Math.ceil(output.length / size));
    for (const [block, peak] of peaks.entries()) {
      expect(peak).toBe(
        Math.max(
          ...output.channels.map((channel) =>
            peakOf(channel, block * size, (block + 1) * size)
          )
        )
      );
    }
  });

  test("makes its generators and its processors from a bundle whose names are minified, as a page built for production has them", async () => {
    // audio.js names a processor by its function's name, which a minifier shortens.
    const [bundle] = (
      await Bun.build({
        entrypoints: [`${import.meta.dir}/index.ts`],
        // What audio.js imports only where it is installed, as a page's bundler leaves it.
        external: ["@audio/mir-chordino", "@audio/mir-nnls-chroma"],
        minify: true,
        target: "bun",
      })
    ).outputs;
    const file = `${tmpdir()}/sound-${crypto.randomUUID()}.js`;
    await Bun.write(file, bundle as Blob);
    try {
      const minified: { renderScript: typeof renderScript } = await import(
        file
      );
      const output = await minified.renderScript(
        "audio(0.25).pluck({ freq: 220 }).compressor().freeverb()"
      );
      expect(output.length).toBeGreaterThanOrEqual(0.25 * output.sampleRate);
      // What a recipe measures the sound with, audio.js loads by its name too.
      const repaired = await minified.renderScript(
        "audio(0.5).osc({ freq: 220 }).enhance('music')"
      );
      expect(repaired.length).toBe(0.5 * repaired.sampleRate);
      const mastered = await minified.renderScript(
        "audio(0.5).osc({ freq: 220 }).deslop()"
      );
      expect(mastered.length).toBe(0.5 * mastered.sampleRate);
    } finally {
      await Bun.file(file).delete();
    }
  });

  test("renders a script changed from the first step it changes, what each step before it made kept", async () => {
    const audio = await loadAudio();
    let counted = 0;
    // A step that counts the samples it is given, as each time it is made.
    audio.op("counted", (input: Float32Array[], output: Float32Array[]) => {
      counted += input[0]?.length ?? 0;
      for (const [index, channel] of input.entries()) {
        output[index]?.set(channel);
      }
    });
    const sources = { "tone.wav": tone() };
    const quiet = await renderScript(
      "audio('tone.wav').counted().gain(-6)",
      sources
    );
    const once = counted;
    expect(once).toBe(RATE);
    const quieter = await renderScript(
      "audio('tone.wav').counted().gain(-12)",
      sources
    );
    expect(counted).toBe(once);
    const [left = new Float32Array()] = quieter.channels;
    expect(peakOf(left, 0, RATE)).toBeCloseTo(
      peakOf(quiet.channels[0] ?? new Float32Array(), 0, RATE) / 2,
      2
    );
    // Made again, nothing renders: the samples are those kept.
    const again = await renderScript(
      "audio('tone.wav').counted().gain(-12)",
      sources
    );
    expect(again.channels).toBe(quieter.channels);
    // A mark made after the steps renders none of them.
    const marked = await renderScript(
      "audio('tone.wav').counted().gain(-12).mark(0.5, 'Here')",
      sources
    );
    expect(counted).toBe(once);
    expect(marked.markers).toEqual([{ label: "Here", time: 0.5 }]);
    // A step before it changed: it is made again.
    await renderScript("audio('tone.wav').gain(-1).counted()", sources);
    expect(counted).toBe(2 * once);
  });

  test("keeps what a step made of a long sound apart, in the browser's files where there are some, and renders a script changed from it", async () => {
    const audio = await loadAudio();
    let counted = 0;
    audio.op("countedLong", (input: Float32Array[], output: Float32Array[]) => {
      counted += input[0]?.length ?? 0;
      for (const [index, channel] of input.entries()) {
        output[index]?.set(channel);
      }
    });
    // Over 8 MiB of samples: 140 s of two channels at 8 kHz.
    const sources = { "long.wav": tone(140) };
    const frames = 140 * RATE;
    const quiet = await renderScript(
      "audio('long.wav').countedLong().gain(-6)",
      sources
    );
    expect(counted).toBe(frames);
    const quieter = await renderScript(
      "audio('long.wav').countedLong().gain(-12)",
      sources
    );
    expect(counted).toBe(frames);
    expect(
      peakOf(quieter.channels[0] ?? new Float32Array(), 0, RATE)
    ).toBeCloseTo(
      peakOf(quiet.channels[0] ?? new Float32Array(), 0, RATE) / 2,
      2
    );
    // Made again, read from what was kept, not held twice.
    const again = await renderScript(
      "audio('long.wav').countedLong().gain(-12)",
      sources
    );
    expect(counted).toBe(frames);
    expect(again.channels[0]).toEqual(quieter.channels[0] ?? []);
  });

  test("renders a copy and the pastes that read it together", async () => {
    expect(
      stagesOf([
        ["gain", {}],
        ["copy", {}],
        ["gain", {}],
        ["paste", {}],
        ["fade", {}],
      ])
    ).toEqual([1, 4, 5]);
    const output = await renderScript(
      "audio('tone.wav').copy({ at: 0, d: 0.25 }).gain(-6).paste(0.5).fade(0.1)",
      { "tone.wav": tone() }
    );
    expect(output.length).toBe(RATE * 1.25);
  });

  test("lands a recipe as its step is made, on the sound the steps before it make, and on one a call takes", async () => {
    await halving("halved");
    const alone = await renderScript("audio('tone.wav').gain(-6).halved()", {
      "tone.wav": tone(),
    });
    expect(
      peakOf(alone.channels[0] ?? new Float32Array(), 0, RATE)
    ).toBeCloseTo(0.125, 2);
    const taken = await renderScript(
      "audio('tone.wav').gain(-200).mix(audio('tone.wav').halved(), 0)",
      { "tone.wav": tone() }
    );
    expect(
      peakOf(taken.channels[0] ?? new Float32Array(), 0, RATE)
    ).toBeCloseTo(0.25, 2);
  });

  test("measures what a normalize is given where it renders with the calls before it: a recipe's, on a sound in memory or in a file, those of a sound a call takes, and those from a copy to its paste", async () => {
    const audio = await loadAudio();
    audio.recipe("levelled", async () => ({
      stages: [
        { args: [40], op: "highpass", why: "" },
        { args: [-20, "lufs"], op: "normalize", why: "" },
      ],
    }));
    // The long one's first step is kept in a file, over 8 MiB of samples.
    const sources = { "long.wav": tone(140), "tone.wav": tone(2) };
    const levels = await Promise.all(
      [
        "audio('tone.wav').levelled()",
        "audio('long.wav').gain(-6).levelled()",
        "audio('tone.wav').gain(-200).mix(audio('tone.wav').highpass(40).normalize(-20, 'lufs'), 0)",
        "audio('tone.wav').copy({ at: 0, d: 0.5 }).highpass(40).normalize(-20, 'lufs').paste(0).crop({ at: 0.5, d: 2 })",
      ].map(async (script) => {
        const { levels: made } = await renderScript(script, sources);
        return Math.round(made?.loudness ?? 0);
      })
    );
    expect(levels).toEqual([-20, -20, -20, -20]);
  });

  test("makes a step that reads the whole sound in a Worker, one of a sound a call takes too, and comes to what the page makes of it, its marks where they stand", async () => {
    const posted = spyOn(Worker.prototype, "postMessage");
    /** The edits the page has sent to Workers. */
    const sent = () =>
      posted.mock.calls.flatMap(([message]) =>
        ((message as Partial<SentStage>).edits ?? []).map(([type]) => type)
      );
    const sources = { "loud.wav": clipped(), "tone.wav": tone() };
    // What each script opens is changed by nothing at first on the page, so it is not taken from what a Worker made.
    const scripts = (first: string) => [
      `audio('loud.wav')${first}.mark(0.15, 'Here').enhance('music').crop({ at: 0.1, d: 0.1 })`,
      `audio('tone.wav')${first}.gain(-6).mix(audio('tone.wav')${first}.gain(-3).dehum(), 0)`,
      `audio('tone.wav')${first}.gain(-6).convolve(audio('tone.wav')${first}.crop({ at: 0, d: 0.1 }))`,
    ];
    const apart = await Promise.all(
      scripts("").map((script) => renderScript(script, sources))
    );
    expect(sent().toSorted()).toEqual(["convolve", "dehum", "enhance"]);
    posted.mockClear();
    const here = await onPage(() =>
      Promise.all(
        scripts(".gain(0)").map((script) => renderScript(script, sources))
      )
    );
    expect(sent()).toEqual([]);
    posted.mockRestore();
    for (const [index, { channels, markers }] of here.entries()) {
      expect(apart[index]?.channels).toEqual(channels);
      expect(apart[index]?.markers).toEqual(markers);
    }
    expect(apart[0]?.markers).toEqual([
      { label: "Here", time: expect.closeTo(0.05) },
    ]);
  });

  test("makes an edit that reads the whole sound on what the step before it made, in a Worker or on the page", async () => {
    const sources = { "tone.wav": tone() };
    const levelsOf = (first: string) =>
      Promise.all(
        ["pitchShift(3)", "dehum()", "leveler()", "stretchWsola(1.2)"].map(
          async (call) => {
            const { channels } = await renderScript(
              `audio('tone.wav')${first}.gain(-6).${call}`,
              sources
            );
            return peakOf(channels[0] ?? new Float32Array(), 0, RATE);
          }
        )
      );
    const apart = await levelsOf("");
    expect(Math.min(...apart)).toBeGreaterThan(0.1);
    expect(await onPage(() => levelsOf(".gain(0)"))).toEqual(apart);
  });

  test("repairs a clipped recording once, though enhance() runs the repair to plan it, then lands it", async () => {
    const repairs = spyOn(await import("@audio/denoise-declip"), "declipAsync");
    const sources = { "loud.wav": clipped() };
    await onPage(async () => {
      const output = await renderScript(
        "audio('loud.wav').gain(-2).enhance('music')",
        sources
      );
      expect(output.length).toBe(RATE / 5);
      expect(repairs).toHaveBeenCalledTimes(1);
      // Another sound is repaired in its turn, though the last was as long.
      await renderScript("audio('loud.wav').gain(-1).declip()", sources);
      expect(repairs).toHaveBeenCalledTimes(2);
    });
    repairs.mockRestore();
  });

  test("still makes a script that calls enhance() by the name it had, auto()", async () => {
    const [now, was] = await Promise.all(
      ["enhance", "auto"].map((name) =>
        renderScript(`audio('tone.wav').${name}('music')`, {
          "tone.wav": tone(),
        })
      )
    );
    expect(was?.channels).toEqual(now?.channels as Float32Array[]);
  });

  test("refuses a call that is not an edit, and one audio.js has not", async () => {
    const sources = { "tone.wav": tone() };
    await expect(
      renderScript("audio('tone.wav').save('x.wav')", sources)
    ).rejects.toThrow("save() is not an edit");
    await expect(
      renderScript("audio('tone.wav').nothing()", sources)
    ).rejects.toThrow("audio.js has no nothing()");
  });
});

describe("ScriptSound", () => {
  test("runs its script, tells it ran, and runs it again once changed", async () => {
    const sound = new ScriptSound({
      script: "audio('tone.wav')",
      sources: { "tone.wav": tone() },
    });
    const ran: number[] = [];
    sound.addEventListener("run", () => ran.push(sound.duration));
    expect(sound.duration).toBe(0);
    await sound.run();
    expect(ran).toEqual([1]);
    sound.script = "audio('tone.wav').crop({ at: 0, d: 0.5 })";
    expect(await sound.run()).toMatchObject({ length: RATE / 2 });
    expect(ran).toEqual([1, 0.5]);
    sound.dispose();
  });

  test("tells how much of its script is made as a run makes it, and follows nothing while it does not play", async () => {
    const sound = new ScriptSound({
      script: "audio('tone.wav').highpass(80).gain(-3)",
      sources: { "tone.wav": tone(2) },
    });
    const told: (number | null)[] = [];
    sound.addEventListener("making", () => told.push(sound.making));
    await sound.run();
    expect(told[0]).toBe(0);
    expect(told.at(-1)).toBeNull();
    expect(told.slice(0, -1).every((part) => part !== null && part <= 1)).toBe(
      true
    );
    expect(await sound.follow("audio('tone.wav').highpass(200)")).toBe(false);
    sound.dispose();
  });

  test("is muted as a media element is, told by volumechange, and stays muted through a run", async () => {
    const sound = new ScriptSound({
      script: "audio('tone.wav').gain(-3)",
      sources: { "tone.wav": tone(1) },
    });
    let told = 0;
    sound.addEventListener("volumechange", () => {
      told += 1;
    });
    expect(sound.muted).toBe(false);
    sound.muted = true;
    sound.muted = true;
    expect(told).toBe(1);
    sound.script = "audio('tone.wav').gain(-6)";
    await sound.run();
    expect(sound.muted).toBe(true);
    sound.dispose();
  });

  test("gives the last run alone, and says what went wrong", async () => {
    const sound = new ScriptSound({ sources: { "tone.wav": tone() } });
    sound.script = "audio('tone.wav')";
    const first = sound.run();
    sound.script = "audio('tone.wav').crop({ at: 0, d: 0.25 })";
    const second = sound.run();
    expect(await first).toBeNull();
    expect(await second).toMatchObject({ length: RATE / 4 });
    sound.script = "audio('tone.wav').play()";
    expect(await sound.run()).toBeNull();
    expect(sound.error).toContain("play() is not an edit");
    sound.dispose();
  });

  test("gives up a recipe being planned once its script changes", async () => {
    const plan = Promise.withResolvers<void>();
    await halving("halved-late", plan.promise);
    const sound = new ScriptSound({
      script: "audio('tone.wav').halvedLate()",
      sources: { "tone.wav": tone() },
    });
    const first = sound.run();
    const late = new Promise((resolve) => setTimeout(resolve, 1000, "late"));
    sound.script = "audio('tone.wav')";
    expect(await sound.run()).toMatchObject({ length: RATE });
    expect(await Promise.race([first, late])).toBeNull();
    plan.resolve();
    sound.dispose();
  });

  test("plays samples given in place of what its script makes, until it runs again", async () => {
    const sound = new ScriptSound({
      script: "audio('tone.wav')",
      sources: { "tone.wav": tone() },
    });
    await sound.run();
    const quarter = new Float32Array(RATE / 4).fill(0.25);
    const heard = await sound.hear({ channels: [quarter], sampleRate: RATE });
    expect(heard).toMatchObject({ length: RATE / 4 });
    expect(heard?.levels?.peak).toBeCloseTo(-12, 0);
    expect(sound.duration).toBe(0.25);
    // Run again, the same script makes its own sound.
    expect(await sound.run()).toMatchObject({ length: RATE });
    sound.dispose();
  });
});

describe("Kept.make", () => {
  const always = () => true;
  /** A step that prepares until it is told to end, as a declip does while its jobs are made: how many times it was asked to, and its end; on a page that opens the tone, or on another (`page`), which keeps what it makes apart. */
  const longStep = async () => {
    const module = await import("audio");
    const { default: audio } = module;
    const { promise, resolve: end } = Promise.withResolvers<void>();
    const step = { asked: 0, end };
    const name = `long-step-${crypto.randomUUID()}`;
    audio.op(name, {
      prepare: () => {
        step.asked += 1;
        return promise;
      },
      process: (input, output) => {
        for (const [index, channel] of output.entries()) {
          channel.set(input[index] ?? []);
        }
      },
    });
    const page = async () => {
      const kept = createKept(module, createThreads().wait);
      const [root, over] = await Promise.all(
        [1, 0.5].map((seconds) => kept.open([...tone(seconds).channels], RATE))
      );
      return {
        chain: (gain: number) =>
          audio
            .from(root)
            .mix(audio.from(over), 0.5)
            .run([name, {}])
            .gain(gain),
        kept,
      };
    };
    return { ...(await page()), page, step };
  };
  /** Makes the clock say that ten seconds went by, till the test ends. */
  const wait10 = () => {
    const now = performance.now.bind(performance);
    return spyOn(performance, "now").mockImplementation(() => now() + 10_000);
  };
  const pause = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  test("goes on with a step being made when the script changes after it, and never makes it twice", async () => {
    const { chain, kept, step } = await longStep();
    let wanted = true;
    const first = kept.make(chain(0), [], () => wanted);
    await pause(20);
    wanted = false;
    const parts: number[] = [];
    const second = kept.make(chain(-6), [], always, (part) => parts.push(part));
    // Past the looks that give up what nothing wants.
    await pause(350);
    expect(step.asked).toBe(1);
    step.end();
    const made = await second;
    expect(await first).toBeNull();
    expect(
      peakOf(made?.channels[0] ?? new Float32Array(), 0, RATE / 2)
    ).toBeCloseTo(0.25, 1);
    expect(parts.at(-1)).toBe(1);
    expect(parts).toEqual(parts.toSorted((a, b) => a - b));
  });

  test("gives up a step once no script wants it, and makes it again when one does", async () => {
    const { chain, kept, step } = await longStep();
    let wanted = true;
    const first = kept.make(chain(0), [], () => wanted);
    await pause(20);
    wanted = false;
    // Given up while it is still being made.
    expect(await first).toBeNull();
    const second = kept.make(chain(0), [], always);
    await pause(20);
    expect(step.asked).toBe(2);
    step.end();
    expect((await second)?.channels[0]).toHaveLength(RATE);
  });

  test("says the last step that took long, which a page at another visit makes the chain from", async () => {
    const { chain, kept, page, step } = await longStep();
    const making = kept.make(chain(-6), [], always);
    await pause(20);
    const clock = wait10();
    step.end();
    const made = await making;
    clock.mockRestore();
    const { sound, ...slow } = made?.slow ?? {
      key: "",
      markers: [],
      marks: "",
      most: 0,
      regions: [],
      sound: null,
    };
    expect(slow.most).toBeGreaterThan(9000);
    const channels = (await sound?.read()) as Float32Array[];
    const { asked } = step;

    const other = await page();
    await other.kept.adopt({ ...slow, channels, sampleRate: RATE });
    const again = await other.kept.make(other.chain(-12), [], always);
    expect(step.asked).toBe(asked);
    // The tone alone at first, 12 dB down, then the other over it.
    const [left = new Float32Array()] = again?.channels ?? [];
    expect(peakOf(left, 0, RATE / 2)).toBeCloseTo(0.125, 2);
    expect(peakOf(left, RATE / 2, RATE)).toBeGreaterThan(0.2);
    expect(again?.slow).toMatchObject(slow);
    // It is said as long as the chain has it, made again or not.
    const last = await other.kept.make(other.chain(-12), [], always);
    expect(last?.slow?.key).toBe(slow.key);
    expect(last?.slow?.sound).not.toBeNull();
  });

  test("says none of a chain made in a moment", async () => {
    const { chain, kept, step } = await longStep();
    step.end();
    expect((await kept.make(chain(-6), [], always))?.slow).toBeUndefined();
  });
});

describe("Kept.live", () => {
  /** A chain's sounds, opened and kept, as `renderScript` keeps them. */
  const keeping = async (seconds: number) => {
    const module = await import("audio");
    const kept = createKept(module, createThreads().wait);
    const root = await kept.open([...tone(seconds).channels], RATE);
    return { from: () => module.default.from(root), kept };
  };
  const always = () => true;
  /** The loudest difference between `live` and `made` over a second from `at`. */
  const apart = async (
    live: { read: (range: object) => Promise<Float32Array[]> },
    made: readonly Float32Array[],
    at: number
  ) => {
    const [read = new Float32Array()] = await live.read({ at, duration: 1 });
    const [whole = new Float32Array()] = made;
    const part = whole.subarray(at * RATE, (at + 1) * RATE);
    return Math.max(
      ...read.map((sample, index) => Math.abs(sample - (part[index] ?? 0)))
    );
  };

  test("plays a step changed from what was kept before it, as it is made", async () => {
    const { from, kept } = await keeping(4);
    const chain = (hz: number) =>
      from().highpass(40).gain(-6).highpass(hz).gain(3);
    await kept.make(chain(80), [], always);
    const live = await kept.live(chain(200), []);
    // The steps after the first that changed, the ones before it kept.
    expect(live?.edits.map(([type]) => type)).toEqual(["highpass", "gain"]);
    const made = await kept.make(chain(200), [], always);
    expect(await apart(live as never, made?.channels ?? [], 2)).toBeLessThan(
      1e-3
    );
    // Once made, it plays as it was kept, with nothing left to render.
    const whole = await kept.live(chain(200), []);
    expect(whole?.edits).toHaveLength(0);
  });

  test("plays a normalize after a step changed as it last came to, its peaks held", async () => {
    const { from, kept } = await keeping(4);
    const chain = (hz: number) => from().highpass(hz).normalize(-20, "lufs");
    expect(await kept.live(chain(80), [])).toBeNull();
    await kept.make(chain(80), [], always);
    const live = await kept.live(chain(100), []);
    expect(live?.edits.map(([type]) => type)).toEqual([
      "highpass",
      "gain",
      "ceiling",
    ]);
    const made = await kept.make(chain(100), [], always);
    expect(await apart(live as never, made?.channels ?? [], 2)).toBeLessThan(
      0.01
    );
  });

  test("plays none of a chain where a step after the change reads the whole sound", async () => {
    const { from, kept } = await keeping(2);
    const dehumLast = (hz: number) => from().highpass(hz).run(["dehum", {}]);
    await kept.make(dehumLast(80), [], always);
    expect(await kept.live(dehumLast(100), [])).toBeNull();
    // A recipe is planned on the whole sound before any of it renders.
    await halving("halved-live");
    const recipeLast = (hz: number) =>
      from().highpass(hz).run(["halved-live", {}]);
    expect(await kept.live(recipeLast(100), [])).toBeNull();
    const dehumFirst = (hz: number) => from().run(["dehum", {}]).highpass(hz);
    await kept.make(dehumFirst(80), [], always);
    expect(
      (await kept.live(dehumFirst(100), []))?.edits.map(([type]) => type)
    ).toEqual(["highpass"]);
  });
});

describe("plannedOf", () => {
  /** Half a second of silence each side of two seconds of a tone at half scale. */
  const quiet = () => {
    const channel = Float32Array.from({ length: 3 * RATE }, (_, index) =>
      index > RATE / 2 && index < 2.5 * RATE ? 0.5 * Math.sin(index / 4) : 0
    );
    return {
      "a.wav": { channels: [channel, channel.slice()], sampleRate: RATE },
    };
  };
  const callOf = (text: string) => {
    const call = readScript(`audio('a.wav').${text}`).sounds[0]?.chain.calls[0];
    if (!call) {
      throw new Error("no call");
    }
    return call;
  };

  test("is what audio.js makes of a call on the sound before it renders it: a trim's crop, a normalize's gain", async () => {
    const sources = quiet();
    const [trim] =
      (await plannedOf("audio('a.wav')", callOf("trim(-40)"), sources)) ?? [];
    expect(trim?.[0]).toBe("crop");
    const { at = 0, duration = 0 } = (trim?.[1] ?? {}) as {
      at?: number;
      duration?: number;
    };
    // To the block: the tone starts at half a second and ends at two and a half.
    expect(at).toBeGreaterThan(0.3);
    expect(at).toBeLessThanOrEqual(0.5);
    expect(at + duration).toBeGreaterThanOrEqual(2.5);
    const normalized = await plannedOf(
      "audio('a.wav')",
      callOf("normalize(-12)"),
      sources
    );
    const gain = normalized?.find(([type]) => type === "gain")?.[1].value;
    // Half scale is -6 dB: down 6 dB more.
    expect(gain).toBeCloseTo(-6, 1);
    expect(
      await plannedOf("audio('a.wav')", callOf("highpass(80)"), sources)
    ).toBeNull();
  });
});

describe("differenceOf", () => {
  test("is what the last steps change, sample for sample, or why there is none", async () => {
    const sources = { "tone.wav": tone() };
    const left = await differenceOf(
      "audio('tone.wav').gain(-6)",
      "audio('tone.wav')",
      sources
    );
    if ("why" in left) {
      throw new Error(left.why);
    }
    // Six dB down leaves about half: the difference is the other half, inverted.
    const [channel] = left.channels;
    expect(channel?.length).toBe(RATE);
    expect(peakOf(channel as Float32Array, 0, RATE)).toBeCloseTo(
      0.5 * 0.4988,
      2
    );
    expect(
      await differenceOf(
        "audio('tone.wav').crop({ at: 0, d: 0.5 })",
        "audio('tone.wav')",
        sources
      )
    ).toEqual({ why: "changes the length" });
  });
});

describe("soundCalls", () => {
  test("lists the calls a script may make, with their parameters where audio.js says them, and none that plays, saves or listens", async () => {
    const calls = await soundCalls();
    const named = new Map(calls.map((call) => [call.name, call]));
    expect(named.get("normalize")?.params).toStrictEqual(["target", "mode"]);
    expect(named.get("highpass")?.params).toStrictEqual(["freq", "order"]);
    // A plugin's, loaded when it is first called: its parameters unknown till then.
    expect(named.has("compressor")).toBe(true);
    expect(named.has("pluck")).toBe(true);
    expect(named.has("enhance")).toBe(true);
    // A plan is no sound; `auto` is what `enhance` was called.
    for (const name of [
      "play",
      "save",
      "on",
      "stat",
      "spectrum",
      "plan",
      "auto",
    ]) {
      expect(named.has(name)).toBe(false);
    }
    expect(calls.every((call) => CALL_NAME.test(call.name))).toBe(true);
  });
});
