import type { Rendered, SentStage } from "./kept";
import { LOOK, type Waited, wanted } from "./threads";

/** What a Worker that makes stages posts to the page: once, whether it can make any; then, of each, how much is made, from 0 to 1, and what it came to, nothing where it failed. */
interface Posted {
  readonly made?: Rendered;
  readonly part?: number;
  readonly started?: boolean;
}

/** Makes stages in Workers, as `createStageWorkers` gives it. */
export interface StageWorkers {
  /**
   * What the stage `take` gives comes to, made in a Worker, `told` how much
   * of it is as it goes: `null` once `going()` says it is not wanted,
   * `undefined` where no Worker makes it, for the page to make it itself.
   */
  readonly make: (
    take: () => Promise<SentStage | null>,
    waited: Pick<Waited, "going" | "told">
  ) => Promise<Rendered | null | undefined>;
  /** Has every Worker started as `start` starts one, and none from the engine's address any more. */
  readonly startWith: (start: () => Worker) => void;
}

/** What a Worker of ours is known by: false on it from its start, true once the engine it imports serves the page. */
const SERVES = "audio-ui.stage-worker";
/** How long a Worker is kept for the next stage, in milliseconds: it holds some 70 MB, let go of after. */
const REST = 30_000;
/** The most stages made at once, a Worker each, with the sound it edits: the others wait for their turn. */
const MOST = 4;

/**
 * What a Worker starts from: it imports the engine from the page's own file
 * of it, at `address`, which serves the page from then on (`serveStages`),
 * then says whether it does. Its `document` is what Vite loads a file with,
 * by links to what the file needs, what the client Vite serves in development
 * looks for as it loads, and no more: a bundler may put what the engine shares
 * with a page in the page's own first file (Rollup does), which starts by
 * watching the page for such links and stops there, a Worker having no
 * `MutationObserver`, before it runs any of the page.
 */
const sourceOf = (address: string) => `
const serves = Symbol.for("${SERVES}");
globalThis[serves] = false;
globalThis.document = {
  createElement: () => ({ setAttribute() {} }),
  getElementsByTagName: () => [],
  head: { appendChild() {} },
  querySelector: () => null,
  querySelectorAll: () => [],
};
const say = () => postMessage({ started: globalThis[serves] });
import(${JSON.stringify(address)}).then(say, say);
`;

/** What `sourceOf` has a Worker do, for one whose file a bundler makes (`stage-maker.ts`): it says whether the engine `load` imports serves the page. */
export function startServing(load: () => Promise<unknown>) {
  const serves = Symbol.for(SERVES);
  Reflect.set(globalThis, serves, false);
  const say = () => postMessage({ started: Reflect.get(globalThis, serves) });
  load().then(say, say);
}

/** Whether this runs in a Worker of ours, and not on a page. */
const inWorker = () => Reflect.has(globalThis, Symbol.for(SERVES));

/** Every channel's memory, handed over with a message, not copied. */
const memoryOf = (sounds: readonly { channels: readonly Float32Array[] }[]) =>
  sounds.flatMap(({ channels }) =>
    channels.map(({ buffer }) => buffer as ArrayBuffer)
  );

/** What `worker` makes of `stage`, `told` how much of it is: nothing where it fails, for the page to say why as it makes it itself. */
const madeBy = (
  worker: Worker,
  stage: SentStage,
  told: (part: number) => void
) =>
  new Promise<Rendered | undefined>((resolve) => {
    worker.onmessage = ({ data }: MessageEvent<Posted>) => {
      if (data.part === undefined) {
        resolve(data.made);
      } else {
        told(data.part);
      }
    };
    worker.onerror = () => resolve(undefined);
    worker.postMessage(stage, memoryOf([stage, ...stage.sounds]));
  });

/**
 * Workers that make the stages of a chain that read a whole sound at once (a
 * repair, a recipe's measures), so that the page goes on meanwhile. Each has
 * the engine of its own, imported from the page's file of it (`address`, the
 * engine's `import.meta.url`): nothing is written twice, and a bundler needs
 * no word of it, but one that gives a module no address a page imports from,
 * whose own Worker is given instead (`startWith`). One is started by the first
 * stage, one more for each made beside it, `MOST` in all; the last to end is
 * kept a while for the next. Where none starts (a page whose policy refuses
 * them, a bundle that gives the engine no file it can be imported from alone),
 * no other is tried.
 */
export function createStageWorkers(
  address: string,
  start: (from: string) => Worker = (from) =>
    new Worker(from, { type: "module" })
): StageWorkers {
  /** What starts them, in place of `start`. */
  let given: (() => Worker) | undefined;
  /** Where the Workers start from, one address for them all. */
  let from: string | undefined;
  let idle: Worker | null = null;
  let resting: ReturnType<typeof setTimeout> | undefined;
  let startable = typeof Worker === "function" && !inWorker();
  /** How many stages are being made, and what has each that waits go on. */
  let making = 0;
  const waiting: (() => void)[] = [];

  /** The file of ours they start from, which imports the engine from its address. */
  const own = () => {
    from ??= URL.createObjectURL(
      new Blob([sourceOf(address)], { type: "text/javascript" })
    );
    return from;
  };

  /** The Worker kept, if there is one: it is no longer. */
  const taken = () => {
    const worker = idle;
    idle = null;
    clearTimeout(resting);
    return worker;
  };

  /** A Worker the engine serves from; none where it does not come to that. */
  const started = () =>
    new Promise<Worker | null>((resolve) => {
      const worker = given ? given() : start(own());
      const said = (serves = false) => {
        if (!serves) {
          worker.terminate();
        }
        resolve(serves ? worker : null);
      };
      worker.onmessage = ({ data }: MessageEvent<Posted>) => said(data.started);
      worker.onerror = () => said();
    }).catch(() => null);

  /** A stage made in a Worker, as `make` says, in its turn. */
  const madeApart: StageWorkers["make"] = async (take, { going, told }) => {
    if (!going()) {
      // Given up as it waited.
      return null;
    }
    const worker = taken() ?? (startable ? await started() : null);
    if (!worker) {
      startable = false;
      return;
    }
    let made: Rendered | null | undefined;
    try {
      const stage = await take();
      made =
        stage &&
        (await wanted(madeBy(worker, stage, told), going, () => undefined));
      return made;
    } finally {
      if (made && !idle) {
        idle = worker;
        resting = setTimeout(() => taken()?.terminate(), REST);
      } else {
        // Given up, failed, or one more than the next stage needs.
        worker.terminate();
      }
    }
  };

  const make: StageWorkers["make"] = async (take, waited) => {
    if (making === MOST) {
      await new Promise<void>((resolve) => {
        waiting.push(resolve);
      });
    } else {
      making += 1;
    }
    try {
      return await madeApart(take, waited);
    } finally {
      const next = waiting.shift();
      if (next) {
        // Its turn goes to the first that waits.
        next();
      } else {
        making -= 1;
      }
    }
  };

  return {
    make,
    startWith: (starts) => {
      given = starts;
    },
  };
}

/** Makes with `render`, in a Worker of ours, each stage the page sends it; does nothing on a page. */
export function serveStages(
  render: (
    stage: SentStage,
    told: (part: number) => void
  ) => Promise<Rendered | null>
) {
  if (!inWorker()) {
    return;
  }
  const post = (message: Posted, transfer: ArrayBuffer[] = []) =>
    postMessage(message, { transfer });
  addEventListener("message", async ({ data }: MessageEvent<SentStage>) => {
    let last = 0;
    const told = (part: number) => {
      const now = performance.now();
      if (now - last >= LOOK) {
        last = now;
        post({ part });
      }
    };
    const made = await render(data, told).catch(() => null);
    post(made ? { made } : {}, made ? memoryOf([made]) : []);
  });
  Reflect.set(globalThis, Symbol.for(SERVES), true);
}
