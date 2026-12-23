import type { AudioInstance } from "audio";
import { JOBS_WORKER } from "./jobs-worker-source";

/** What audio.js posts to a thread: a call's sound, some of its jobs to make, or its end. */
interface Posted {
  readonly done?: boolean;
  readonly id: number;
  readonly jobs?: readonly unknown[];
}

/** What a thread posts back: what some jobs of a call came to, or what went wrong. */
interface Answer {
  readonly error?: string;
  readonly id: number;
  readonly out?: readonly unknown[];
}

/** One wait on what audio.js makes. */
export interface Waited {
  /** How many calls for jobs it is taken to make: the measure of how much of it is made. */
  readonly calls: number;
  /** Whether it is still wanted. */
  readonly going: () => boolean;
  /** Told how much of it is made as it goes, from 0 to 1. */
  readonly told: (part: number) => void;
}

/** Waits for what audio.js makes, as `createThreads` gives it. */
export type Wait = <Value>(
  made: Promise<Value>,
  waited: Waited
) => Promise<Value | null>;

/** What audio.js runs before the edit of `sound` at `index` renders, for an op that makes its whole output ahead: it writes what it made on the edit's settings. */
export type Prepare = (sound: AudioInstance, index: number) => Promise<unknown>;

/** What such an op made, as audio.js writes it on the edit's settings, under a symbol of its own. */
interface Prepared {
  /** What it was made of: a digest of the samples it took, and its settings. */
  readonly key: string;
  readonly pcm: readonly Float32Array[];
  /** The sound it was last looked for on, by the count of its changes: the same on another sound says nothing. */
  readonly stamp: string;
}

const isPrepared = (value: unknown): value is Prepared => {
  const { key, pcm, stamp } = (value ?? {}) as Partial<Prepared>;
  return (
    typeof key === "string" && typeof stamp === "string" && Array.isArray(pcm)
  );
};

/** How often a wait looks at whether it is still wanted, and tells how much is made, in milliseconds. */
export const LOOK = 100;
/** The batches audio.js hands each thread of a call's jobs: what its first says of how many there are. */
const BATCHES = 8;
/** What a call for jobs is told once nothing waits for them. */
const UNWANTED = "The sound was no longer wanted.";

/** What `made` comes to; `null` once `going()` has said twice in a row that it is not wanted. `look` is called each time it is asked. */
export async function wanted<Value>(
  made: Promise<Value>,
  going: () => boolean,
  look: () => void
): Promise<Value | null> {
  let looking: ReturnType<typeof setInterval> | undefined;
  const givenUp = new Promise<null>((resolve) => {
    let unwanted = 0;
    looking = setInterval(() => {
      look();
      unwanted = going() ? 0 : unwanted + 1;
      if (unwanted > 1) {
        resolve(null);
      }
    }, LOOK);
  });
  try {
    return await Promise.race([made, givenUp]);
  } finally {
    clearInterval(looking);
  }
}

/** Where the workers start from, one address for them all. */
let address: string | undefined;

const startWorker = () => {
  address ??= URL.createObjectURL(
    new Blob([JOBS_WORKER], { type: "text/javascript" })
  );
  return new Worker(address, { type: "module" });
};

/**
 * The threads audio.js makes the jobs of a long step on (a declip rebuilds
 * its sound a block at a time), so that the page goes on meanwhile: Workers,
 * started from a source of their own, whatever bundler the page is built
 * with, by the first jobs asked of them, and let go of once nothing waits
 * for what they make.
 */
export function createThreads(start: () => Worker = startWorker) {
  /** Each thread's end: its worker let go of, the calls it was on told why. */
  const stops: ((why: string) => void)[] = [];
  /** How many jobs each call is taken to have, and how many are made. */
  const calls = new Map<number, { readonly all: number; made: number }>();
  const waits = new Set<Waited>();
  /** How many of the sounds waited for are not made yet, those given up with them. */
  let making = 0;
  /** What the last op prepared through `once` made, and the symbol audio.js keeps it under: held while something is waited for. */
  let last: readonly [symbol, Prepared] | null = null;

  const stopAll = () => {
    calls.clear();
    for (const stop of stops) {
      stop(UNWANTED);
    }
  };

  /** A thread as audio.js takes one, a Worker by its face: a Worker let go of answers nothing, so what it was on is answered here. */
  const make = () => {
    const thread = new EventTarget();
    const on = new Set<number>();
    let worker: Worker | null = null;
    const answer = (data: Answer) =>
      thread.dispatchEvent(new MessageEvent("message", { data }));
    const stop = (why: string) => {
      worker?.terminate();
      worker = null;
      for (const id of [...on]) {
        answer({ error: why, id });
      }
    };
    const started = () => {
      const next = start();
      next.addEventListener("message", ({ data }: MessageEvent<Answer>) => {
        const call = calls.get(data.id);
        if (call) {
          call.made += data.out?.length ?? 0;
        }
        answer(data);
      });
      next.addEventListener("error", ({ message }) =>
        stop(message || "The page could not start a worker.")
      );
      return next;
    };
    const postMessage = (message: Posted) => {
      const { done, id, jobs } = message;
      if (done) {
        on.delete(id);
        const call = calls.get(id);
        if (call) {
          call.made = call.all;
        }
        worker?.postMessage(message);
        return;
      }
      on.add(id);
      if (waits.size === 0 && making > 0) {
        // Asked by a sound given up before it came to its jobs: answered once audio.js has asked for them.
        queueMicrotask(() => stop(UNWANTED));
        return;
      }
      if (jobs && !calls.has(id)) {
        calls.set(id, { all: jobs.length * stops.length * BATCHES, made: 0 });
      }
      worker ??= started();
      worker.postMessage(message);
    };
    stops.push(stop);
    return Object.assign(thread, { postMessage }) as unknown as Worker;
  };

  /** How much of what is waited for is made: its calls for jobs, those under way by their part, of those it is taken to make. */
  const part = () => {
    let made = 0;
    for (const call of calls.values()) {
      made += Math.min(1, call.made / call.all);
    }
    let all = 0;
    for (const waited of waits) {
      all += waited.calls;
    }
    // Never whole before it is: how many calls it makes is a guess.
    return Math.min(0.99, made / Math.max(1, all));
  };

  /** What `made` comes to; `null` once it is not wanted, its jobs stopped where nothing else waits. */
  const wait: Wait = async (made, waited) => {
    const over = () => {
      making -= 1;
    };
    waits.add(waited);
    making += 1;
    made.then(over, over);
    try {
      return await wanted(made, waited.going, () => waited.told(part()));
    } finally {
      waits.delete(waited);
      if (waits.size === 0) {
        last = null;
        stopAll();
      }
    }
  };

  /**
   * `prepare`, run once where a sound being made asks for the same twice in
   * a row: `enhance` runs its declip to plan what follows it, then lands it
   * as an edit, on the same samples. What the last one made is laid on the
   * edit, and audio.js, which knows it by those samples and its settings,
   * takes it as it is or makes its own.
   */
  const once =
    (prepare: Prepare): Prepare =>
    async (sound, index) => {
      const settings = sound.edits[index]?.[1] as
        | Record<symbol, unknown>
        | undefined;
      if (!settings) {
        return prepare(sound, index);
      }
      if (last) {
        const [name, made] = last;
        settings[name] ??= { ...made, stamp: "" };
      }
      const changes = await prepare(sound, index);
      const name = Object.getOwnPropertySymbols(settings).find((each) =>
        isPrepared(settings[each])
      );
      last = name && waits.size > 0 ? [name, settings[name] as Prepared] : null;
      return changes;
    };

  return { make, once, wait };
}
