import { afterEach, describe, expect, test } from "bun:test";
import { solve } from "@audio/denoise-declip";
import type { AudioInstance } from "audio";
import { BUNDLES, inputsHash } from "../../../../../scripts/engine/worklet.ts";
import { JOBS_WORKER_INPUTS } from "./jobs-worker-source";
import { createThreads } from "./threads";

/** A message as a thread posts it back. */
interface Answer {
  error?: string;
  id: number;
  out?: Float64Array[];
}

/** A Worker that answers only when it is told to. */
class FakeWorker extends EventTarget {
  readonly posted: { id: number; jobs?: unknown[] }[] = [];
  stopped = false;
  postMessage(message: { id: number }) {
    this.posted.push(message);
  }
  terminate() {
    this.stopped = true;
  }
  /** Gives back what the jobs of its last batch came to. */
  answer() {
    const { id, jobs = [] } = this.posted.at(-1) ?? { id: 0 };
    this.dispatchEvent(
      new MessageEvent("message", { data: { id, out: jobs } })
    );
  }
}

const started: FakeWorker[] = [];
const fakes = () =>
  createThreads(() => {
    const worker = new FakeWorker();
    started.push(worker);
    return worker as unknown as Worker;
  });
/** What a thread says to audio.js. */
const heard = (thread: Worker) => {
  const answers: Answer[] = [];
  thread.addEventListener("message", ({ data }) => answers.push(data));
  return answers;
};
/** The first thing a thread says to audio.js. */
const answerOf = (thread: Worker) =>
  new Promise<Answer>((resolve) => {
    thread.addEventListener("message", ({ data }) => resolve(data));
  });
const wanted = { calls: 1, going: () => true, told: () => undefined };
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => {
  started.length = 0;
});

describe("the jobs' worker", () => {
  test("is bundled from its sources and its packages as they are: run `bun run engine:worklet` after changing them", async () => {
    const jobs = BUNDLES.find(({ constant }) => constant === "JOBS_WORKER");
    expect(jobs && (await inputsHash(jobs))).toBe(JOBS_WORKER_INPUTS);
  });

  test("makes a declip's jobs as the page would, sample for sample", async () => {
    // A tone cut at half scale: what a declip rebuilds a window of.
    const y = Float32Array.from({ length: 4096 }, (_, index) =>
      Math.max(-0.5, Math.min(0.5, Math.sin(index / 9)))
    );
    const shared = {
      fs: 44_100,
      mask: Int8Array.from(y, (sample) =>
        Math.abs(sample) < 0.5 ? 0 : Math.sign(sample)
      ),
      p: 32,
      y,
    };
    const jobs = [
      { at: 0, r: "ar" as const },
      { at: 1024, r: 0.02 },
    ];
    const thread = createThreads().make();
    const answer = answerOf(thread);
    thread.postMessage({ id: 1, mod: "@audio/denoise-declip", shared });
    thread.postMessage({ at: 0, id: 1, jobs });
    const { error, out } = await answer;
    expect(error).toBeUndefined();
    expect(out).toEqual(jobs.map((job) => solve(shared, job)));
  });

  test("refuses the jobs of a module it does not hold", async () => {
    const thread = createThreads().make();
    const answer = answerOf(thread);
    thread.postMessage({ id: 1, mod: "@audio/another", shared: {} });
    thread.postMessage({ at: 0, id: 1, jobs: [{ at: 0, r: 0 }] });
    const { error, out } = await answer;
    expect(error).toBeDefined();
    expect(out).toBeUndefined();
  });
});

describe("createThreads", () => {
  test("starts a worker with the first jobs a thread is given, and lets go of it once nothing waits", async () => {
    const { make, wait } = fakes();
    const thread = make();
    expect(started).toHaveLength(0);
    const made = Promise.withResolvers<string>();
    const waiting = wait(made.promise, wanted);
    thread.postMessage({ id: 1, shared: {} });
    thread.postMessage({ id: 1, jobs: ["a"] });
    thread.postMessage({ id: 2, shared: {} });
    expect(started).toHaveLength(1);
    made.resolve("made");
    expect(await waiting).toBe("made");
    expect(started[0]?.stopped).toBe(true);
    // Asked again, it starts another.
    thread.postMessage({ id: 3, shared: {} });
    expect(started).toHaveLength(2);
  });

  test("tells how much is made, by the jobs that came back of the calls there are to make", async () => {
    const { make, wait } = fakes();
    const [first] = [make(), make()];
    const parts: number[] = [];
    const made = Promise.withResolvers<void>();
    const waiting = wait(made.promise, {
      ...wanted,
      calls: 2,
      told: (part) => parts.push(part),
    });
    // Two threads of eight batches each: a call of about sixteen jobs.
    first?.postMessage({ id: 1, shared: {} });
    first?.postMessage({ id: 1, jobs: ["a"] });
    for (let batch = 0; batch < 8; batch += 1) {
      started[0]?.answer();
    }
    await pause(120);
    first?.postMessage({ done: true, id: 1 });
    await pause(120);
    made.resolve();
    await waiting;
    expect(parts[0]).toBeCloseTo(0.25);
    expect(parts[1]).toBeCloseTo(0.5);
  });

  test("gives up what is no longer wanted: its worker stopped, the calls it was on told so", async () => {
    const { make, wait } = fakes();
    const thread = make();
    const answers = heard(thread);
    let going = true;
    const waiting = wait(new Promise(() => undefined), {
      ...wanted,
      going: () => going,
    });
    thread.postMessage({ id: 1, shared: {} });
    thread.postMessage({ id: 2, shared: {} });
    await pause(250);
    expect(started[0]?.stopped).toBe(false);
    going = false;
    expect(await waiting).toBeNull();
    expect(started[0]?.stopped).toBe(true);
    expect(answers.map(({ id }) => id)).toEqual([1, 2]);
    expect(answers.every(({ error }) => error)).toBe(true);
    // The sound given up came to its jobs late: they are not made.
    thread.postMessage({ id: 3, shared: {} });
    await pause(0);
    expect(started).toHaveLength(1);
    expect(answers.at(-1)).toMatchObject({ id: 3 });
  });

  test("goes on with what another wait is on when one is given up", async () => {
    const { make, wait } = fakes();
    const thread = make();
    const answers = heard(thread);
    const made = Promise.withResolvers<string>();
    const kept = wait(made.promise, wanted);
    const left = wait(new Promise(() => undefined), {
      ...wanted,
      going: () => false,
    });
    thread.postMessage({ id: 1, shared: {} });
    expect(await left).toBeNull();
    expect(started[0]?.stopped).toBe(false);
    expect(answers).toHaveLength(0);
    made.resolve("made");
    expect(await kept).toBe("made");
  });

  test("lays what a long op last made on the next edit that has it, while a sound is waited for", async () => {
    const { once, wait } = fakes();
    const MADE = Symbol("made");
    const pcm = [new Float32Array(1)];
    /** What the op found on its edit each time it was prepared, as audio.js looks for it. */
    const found: unknown[] = [];
    const prepare = once((sound, index) => {
      const settings = sound.edits[index]?.[1] as Record<symbol, unknown>;
      found.push(settings[MADE]);
      settings[MADE] = { key: "a", pcm, stamp: "1:1:0" };
      return Promise.resolve(true);
    });
    const edited = () =>
      ({ edits: [["declip", {}]] }) as unknown as AudioInstance;
    const twice = async () => {
      expect(await prepare(edited(), 0)).toBe(true);
      await prepare(edited(), 0);
    };
    await wait(twice(), wanted);
    // Its samples, not the sound it was looked for on.
    expect(found).toEqual([undefined, { key: "a", pcm, stamp: "" }]);
    // Nothing is held once the sound is made, nor for one made outside a wait.
    await twice();
    expect(found.slice(2)).toEqual([undefined, undefined]);
  });

  test("says what went wrong with a worker the page could not start", () => {
    const { make } = fakes();
    const thread = make();
    const answers = heard(thread);
    thread.postMessage({ id: 1, shared: {} });
    started[0]?.dispatchEvent(new ErrorEvent("error", { message: "Refused" }));
    expect(answers).toEqual([{ error: "Refused", id: 1 }]);
  });
});
