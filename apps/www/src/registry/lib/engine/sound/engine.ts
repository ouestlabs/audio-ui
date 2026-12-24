/**
 * audio.js as a script's sounds are made with it, loaded the first time a page
 * makes one. The Workers that make its long steps load it too, from the page's
 * own file of it (`import.meta.url`, `stage-worker.ts`): `sound.ts`, which a
 * page loads at start, imports nothing of it but types, or a bundler would put
 * what the two share in the page's first file, and a Worker would run the page.
 */
import { chirp } from "@audio/synth-chirp/audio";
import { kick } from "@audio/synth-drum/audio";
import { modal } from "@audio/synth-modal/audio";
import { noise } from "@audio/synth-noise/audio";
import { osc } from "@audio/synth-osc/audio";
import { pluck } from "@audio/synth-pluck/audio";
import { rhythm } from "@audio/synth-rhythm/audio";
import { sfx } from "@audio/synth-sfx/audio";
import * as audioModule from "audio";
import { createKept } from "./kept";
import { createStageWorkers, serveStages } from "./stage-worker";
import { createThreads, type Prepare } from "./threads";

/** What audio.js adds to the ops it takes from other packages, by their name: its own `prepare`, for one it makes ahead of its render. */
interface Hosting {
  readonly hosted: Partial<
    Record<string, (op: object) => { readonly prepare: Prepare }>
  >;
}

/**
 * Where audio.js loads each family of its processors from, as a bundler sees
 * it: audio.js imports a family by its name the first time one of its
 * processors is made (`compressor()` loads `@audio/dynamics/audio`), a name no
 * bundle follows, so a page could not make it. The meters `enhance` plans
 * with are loaded so too. Its neural ones are the page's to install, as
 * audio.js says when one is called.
 */
export const FAMILIES: Readonly<Record<string, () => Promise<unknown>>> = {
  "@audio/amp/audio": () => import("@audio/amp/audio"),
  "@audio/chain/audio": () => import("@audio/chain/audio"),
  "@audio/defeedback/audio": () => import("@audio/defeedback/audio"),
  "@audio/denoise/audio": () => import("@audio/denoise/audio"),
  "@audio/dynamics/audio": () => import("@audio/dynamics/audio"),
  "@audio/effect/audio": () => import("@audio/effect/audio"),
  "@audio/eq/audio": () => import("@audio/eq/audio"),
  "@audio/filter/audio": () => import("@audio/filter/audio"),
  "@audio/loudness": () => import("@audio/loudness"),
  "@audio/loudness/audio": () => import("@audio/loudness/audio"),
  "@audio/mir/audio": () => import("@audio/mir/audio"),
  "@audio/reverb/audio": () => import("@audio/reverb/audio"),
  "@audio/saturate/audio": () => import("@audio/saturate/audio"),
  "@audio/shift/audio": () => import("@audio/shift/audio"),
  "@audio/spatial/audio": () => import("@audio/spatial/audio"),
  "@audio/spectral/audio": () => import("@audio/spectral/audio"),
  "@audio/stretch/audio": () => import("@audio/stretch/audio"),
  "@audio/synth/audio": () => import("@audio/synth/audio"),
  "@audio/tune/audio": () => import("@audio/tune/audio"),
  // Its entry has no types: the cast keeps them out, the bundler still follows the text.
  "@audio/vocals/audio": () => import("@audio/vocals/audio" as string),
  "@audio/weighting/audio": () => import("@audio/weighting/audio"),
};

/** Where a name exported in camel case changes word (`transientShaper`). */
const WORD_START = /([a-z0-9])([A-Z])/g;

/**
 * Names each processor among `exports` as audio.js names it by its
 * function's name (`transientShaper` is `transient-shaper`), from the name it
 * is exported by: a bundle built for production shortens its functions'
 * names (`compressor` comes to `r`), so audio.js would make none of them.
 */
function namedByExport<Exports>(exports: Exports): Exports {
  for (const [name, value] of Object.entries(exports as object)) {
    const processor = value as { id?: string; params?: unknown };
    if (
      typeof value === "function" &&
      Object.hasOwn(value, "params") &&
      !processor.id
    ) {
      processor.id = name.replace(WORD_START, "$1-$2").toLowerCase();
    }
  }
  return exports;
}

// Nothing here waits: a module that awaits at its top keeps Rolldown, which Vite 8 builds with, from putting what it shares with a page in the page's own file, so a Worker imports it without the page. audio.js has one too, for Node.
await null;

/** audio.js, with its generators. */
export const audio = audioModule.default;

audio.use(
  ...Object.values(
    namedByExport({ chirp, kick, modal, noise, osc, pluck, rhythm, sfx })
  )
);

const threads = createThreads();
const { hosted } = audio as unknown as Hosting;
const { declip } = hosted;
if (declip) {
  // `enhance` runs its declip to plan, then again as it lands: it is made once.
  hosted.declip = (op) => {
    const made = declip(op);
    return { ...made, prepare: threads.once(made.prepare) };
  };
}
if (typeof Worker === "function") {
  // The jobs of a long step (a declip) are made in Workers: the page goes on meanwhile. One that gave audio.js its own keeps them.
  audio.worker ??= threads.make;
}

const named = audio.import;
const imported: typeof named = async (spec) =>
  namedByExport(await (FAMILIES[spec]?.() ?? named(spec)));
audio.import = imported;

const workers = createStageWorkers(import.meta.url);

/** Has the Workers that make the long steps started another way: `sound.ts` says how, where the page's bundler makes their file. Said here, in a module they load themselves, Turbopack would never be done building it. */
export const { startWith } = workers;

/** What each step of the chains made at their last runs, kept. */
export const kept = createKept(audioModule, threads.wait, {
  // A Worker's audio.js is as this module sets it up: a page that sets up its own otherwise, to load another package or to start workers of its own, makes its steps itself.
  make: async (take, waited) =>
    audio.import === imported && audio.worker === threads.make
      ? await workers.make(take, waited)
      : undefined,
});

serveStages(kept.makeSent);
