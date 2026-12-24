import { afterEach, describe, expect, jest, test } from "bun:test";
import { tmpdir } from "node:os";
import { build } from "vite";
import type { Rendered, SentStage } from "./kept";
import { createStageWorkers } from "./stage-worker";

/** A Worker that answers only when it is told to. */
class FakeWorker {
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  readonly posted: unknown[] = [];
  stopped = false;
  postMessage(message: unknown) {
    this.posted.push(message);
  }
  terminate() {
    this.stopped = true;
  }
  says(data: unknown) {
    this.onmessage?.({ data });
  }
}

const RATE = 8000;
const stage = (): SentStage => ({
  channels: [Float32Array.of(0.5, 1)],
  edits: [["halve", {}]],
  markers: [],
  marks: [],
  regions: [],
  sampleRate: RATE,
  sounds: [],
});
const made: Rendered = {
  busy: 1,
  channels: [Float32Array.of(0.25, 0.5)],
  markers: [],
  regions: [],
  sampleRate: RATE,
  stats: undefined,
};
/** A second of a tone. */
const tone = Float32Array.from({ length: RATE }, (_, index) =>
  Math.sin(index / 4)
);
/** How many times a tone goes up through zero: twice as many an octave up. */
const crossingsOf = (samples: Float32Array) =>
  samples.filter(
    (sample, index) => index > 0 && sample >= 0 && (samples[index - 1] ?? 0) < 0
  ).length;
const waited = { going: () => true, told: () => undefined };
const take = () => Promise.resolve(stage());
/** Past what is under way that waits for nothing. */
const settled = () => new Promise((resolve) => setImmediate(resolve));

/** Starts Workers that answer as they are told to, each saying at its start whether the engine serves from it. */
const fakeStarts = (serves = true) => {
  const started: FakeWorker[] = [];
  const start = () => {
    const worker = new FakeWorker();
    started.push(worker);
    setImmediate(() => worker.says({ started: serves }));
    return worker as unknown as Worker;
  };
  /** Till the `index`-th Worker is sent its `count`-th stage. */
  const sent = async (index: number, count = 1): Promise<FakeWorker> => {
    const worker = started[index];
    if (worker && worker.posted.length >= count) {
      return worker;
    }
    await settled();
    return sent(index, count);
  };
  return { sent, start, started };
};

/** `createStageWorkers` over them, started from the engine's address. */
const fakes = (serves = true) => {
  const starts = fakeStarts(serves);
  return { ...starts, workers: createStageWorkers("engine.js", starts.start) };
};

const imports = new Bun.Transpiler({ loader: "ts" });
/** What `file` of this folder loads as it starts, itself among it: files and packages, their types left out. */
const loadedBy = async (
  file: string,
  loaded = new Set<string>()
): Promise<Set<string>> => {
  loaded.add(file);
  if (file.startsWith("./")) {
    const text = await Bun.file(`${import.meta.dir}/${file}.ts`).text();
    await Promise.all(
      imports
        .scanImports(text)
        .filter(
          ({ kind, path }) => kind === "import-statement" && !loaded.has(path)
        )
        .map(({ path }) => loadedBy(path, loaded))
    );
  }
  return loaded;
};

describe("createStageWorkers", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("starts a Worker with the first stage, takes it again for the next, and another for one made beside it", async () => {
    const { sent, started, workers } = fakes();
    const first = workers.make(take, waited);
    (await sent(0)).says({ made });
    expect(await first).toBe(made);
    const second = workers.make(take, waited);
    const beside = workers.make(take, waited);
    (await sent(0, 2)).says({ made });
    (await sent(1)).says({ made });
    expect(await Promise.all([second, beside])).toEqual([made, made]);
    // The last to end is one more than the next stage needs.
    expect(started.map(({ stopped }) => stopped)).toEqual([false, true]);
  });

  test("makes four stages at once, the others in their turn, but one given up as it waits", async () => {
    const { sent, started, workers } = fakes();
    let going = true;
    const first = Array.from({ length: 4 }, () => workers.make(take, waited));
    const unwanted = workers.make(take, { ...waited, going: () => going });
    const last = workers.make(take, waited);
    const four = await Promise.all([0, 1, 2, 3].map((index) => sent(index)));
    going = false;
    four[0]?.says({ made });
    expect(await unwanted).toBeNull();
    (await sent(0, 2)).says({ made });
    expect(await last).toBe(made);
    for (const worker of four.slice(1)) {
      worker.says({ made });
    }
    expect(await Promise.all(first)).toEqual([made, made, made, made]);
    expect(started.length).toBe(4);
  });

  test("tells how much of a stage is made, as its Worker says", async () => {
    const { sent, workers } = fakes();
    const parts: number[] = [];
    const making = workers.make(take, {
      ...waited,
      told: (part) => parts.push(part),
    });
    const worker = await sent(0);
    worker.says({ part: 0.25 });
    worker.says({ part: 0.5 });
    worker.says({ made });
    await making;
    expect(parts).toEqual([0.25, 0.5]);
  });

  test("leaves every stage to the page where the engine serves from no Worker: the one started let go of, no other tried, no sound read for it", async () => {
    const { started, workers } = fakes(false);
    let taken = 0;
    const read = () => {
      taken += 1;
      return take();
    };
    expect(await workers.make(read, waited)).toBeUndefined();
    expect(await workers.make(read, waited)).toBeUndefined();
    expect(started.map(({ stopped }) => stopped)).toEqual([true]);
    expect(taken).toBe(0);
  });

  test("leaves them to it where the page may start none", async () => {
    const workers = createStageWorkers("engine.js", () => {
      throw new Error("Refused by the page's policy.");
    });
    expect(await workers.make(take, waited)).toBeUndefined();
  });

  test("starts them as the page's bundler does once it is given how, and none from the engine's address", async () => {
    const { started, workers } = fakes();
    const bundled = fakeStarts();
    workers.startWith(bundled.start);
    const making = workers.make(take, waited);
    (await bundled.sent(0)).says({ made });
    expect(await making).toBe(made);
    expect(started).toEqual([]);
  });

  test("makes a stage in the Worker whose file a bundler makes", async () => {
    const workers = createStageWorkers("nowhere.js");
    workers.startWith(
      () =>
        new Worker(new URL("./stage-maker.ts", import.meta.url), {
          type: "module",
        })
    );
    const output = await workers.make(
      () =>
        Promise.resolve({
          ...stage(),
          channels: [tone.slice()],
          edits: [["pitch-shift", { semitones: 12 }]],
        }),
      waited
    );
    const [shifted = new Float32Array()] = output?.channels ?? [];
    expect(crossingsOf(shifted) / crossingsOf(tone)).toBeCloseTo(2, 1);
  });

  test("leaves a stage that fails to the page, its Worker let go of, and makes the next in another", async () => {
    const { sent, started, workers } = fakes();
    const failed = workers.make(take, waited);
    (await sent(0)).says({});
    expect(await failed).toBeUndefined();
    const broken = workers.make(take, waited);
    (await sent(1)).onerror?.();
    expect(await broken).toBeUndefined();
    const next = workers.make(take, waited);
    (await sent(2)).says({ made });
    expect(await next).toBe(made);
    expect(started.map(({ stopped }) => stopped)).toEqual([true, true, false]);
  });

  test("gives up a stage no longer wanted, its Worker let go of, as it is made or as its sound is read", async () => {
    const { sent, started, workers } = fakes();
    let going = true;
    const making = workers.make(take, { ...waited, going: () => going });
    await sent(0);
    going = false;
    expect(await making).toBeNull();
    expect(await workers.make(() => Promise.resolve(null), waited)).toBeNull();
    const unread = workers.make(
      () => Promise.reject(new Error("No such sound.")),
      waited
    );
    await expect(unread).rejects.toThrow("No such sound.");
    expect(started.map(({ stopped }) => stopped)).toEqual([true, true, true]);
  });

  test("lets go of a Worker nothing has asked for in a while", async () => {
    const { sent, started, workers } = fakes();
    const making = workers.make(take, waited);
    const worker = await sent(0);
    jest.useFakeTimers();
    worker.says({ made });
    await making;
    jest.advanceTimersByTime(29_000);
    expect(started[0]?.stopped).toBe(false);
    jest.advanceTimersByTime(2000);
    expect(started[0]?.stopped).toBe(true);
  });

  test("imports an engine that shares nothing with what a page loads at its start, which Rollup would put in the page's own file", async () => {
    const [page, engine] = await Promise.all([
      loadedBy("./index"),
      loadedBy("./engine"),
    ]);
    expect(engine).toContain("audio");
    expect([...page].filter((each) => engine.has(each))).toEqual([]);
  });

  test("imports the engine from a page Vite built that shares code with it, by the loader Vite gives a page, and without running the page", async () => {
    const folder = `${tmpdir()}/stage-worker-${crypto.randomUUID()}`;
    await Promise.all([
      Bun.write(
        `${folder}/index.html`,
        `<script type="module" src="/page.ts"></script>`
      ),
      Bun.write(
        `${folder}/page.ts`,
        `import { measureTruePeak } from "${import.meta.dir}/../analysis/loudness";
import { renderScript } from "${import.meta.dir}/index";
document.title = "The page runs";
Object.assign(globalThis, { measureTruePeak, renderScript });`
      ),
    ]);
    await build({ configFile: false, logLevel: "error", root: folder });
    const [engine] = new Bun.Glob("dist/assets/engine-*.js").scanSync(folder);
    // Vite gives a module its real address: it has no file to make for a Worker (`bundledWorker`, in `sound.ts`).
    expect([
      ...new Bun.Glob("dist/assets/stage-maker*").scanSync(folder),
    ]).toEqual([]);
    const { make } = createStageWorkers(
      `file://${folder}/${engine}`,
      (from) =>
        // As a browser's, it has no `process`, by which audio.js would take it for Node's.
        new Worker(
          URL.createObjectURL(
            new Blob([`globalThis.process = undefined;\nimport("${from}");`])
          ),
          { type: "module" }
        )
    );
    // Its family is loaded as the stage asks for it.
    const output = await make(
      () =>
        Promise.resolve({
          ...stage(),
          channels: [tone.slice()],
          edits: [["pitch-shift", { semitones: 12 }]],
        }),
      waited
    );
    const [shifted = new Float32Array()] = output?.channels ?? [];
    expect(shifted).toHaveLength(RATE);
    expect(crossingsOf(shifted) / crossingsOf(tone)).toBeCloseTo(2, 1);
  });
});
