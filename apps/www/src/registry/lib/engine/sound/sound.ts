import type { AudioInstance, AudioStats } from "audio";
import {
  type ChainMark,
  createKept,
  type Kept,
  type Made,
  type SlowStep,
} from "./kept";
import {
  isChain,
  readScript,
  type SoundChain,
  type SoundScript,
  type SoundValue,
} from "./script";
import { createThreads, type Prepare } from "./threads";

type AudioJs = typeof import("audio").default;

/** audio.js, and what each step of the chains it made at their last runs, kept. */
interface Engine {
  readonly audio: AudioJs;
  readonly kept: Kept;
}

/** What audio.js adds to the ops it takes from other packages, by their name: its own `prepare`, for one it makes ahead of its render. */
interface Hosting {
  readonly hosted: Partial<
    Record<string, (op: object) => { readonly prepare: Prepare }>
  >;
}

/** A sound's samples, a channel each, at their rate. */
export interface SoundSamples {
  readonly channels: readonly Float32Array[];
  readonly sampleRate: number;
}

/** The sounds a script opens by name (`audio('chime.wav')`); any other name is an address audio.js opens itself. */
export type SoundSources = Readonly<Record<string, SoundSamples>>;

/** A moment a `mark(time, label)` step marks, where audio.js placed it once the steps after it were made: in seconds of the sound made. */
export interface SoundMarker {
  readonly label: string;
  readonly time: number;
}

/** A stretch a `mark({ at, d }, label)` step marks, where audio.js placed it once the steps after it were made: in seconds of the sound made. */
export interface SoundRegion {
  readonly at: number;
  readonly duration: number;
  readonly label: string;
}

/** How a sound reads, as audio.js measured it as it was made: from the stats it keeps of each block, none of it reading the samples again but the block its peak is in. */
export interface SoundLevels {
  /** The loudest sample of each of its blocks (`size` frames, audio.js's), across its channels, as a gain: what `detectSilences` finds its pauses in (its `blocks`), its samples not read again. */
  readonly blocks: { readonly peaks: Float32Array; readonly size: number };
  /** With two channels or more, how alike the first two are, from -1 to 1; with one, `null`. */
  readonly correlation: number | null;
  /** Each channel's RMS level, in dBFS. */
  readonly levels: readonly number[];
  /** Its integrated loudness, in LUFS (BS.1770). */
  readonly loudness: number;
  /** Its loudest sample, in dBFS. */
  readonly peak: number;
  /** Where its loudest sample is, in seconds. */
  readonly peakAt: number;
  /** Its RMS level over every channel, in dBFS. */
  readonly rms: number;
}

/** What a script came to: its samples, a channel each, and how many there are of each; the moments and stretches its `mark()` steps marked, by time; how it reads, where the engine made it. */
export interface SoundOutput {
  readonly channels: Float32Array[];
  readonly length: number;
  /** How it reads, as audio.js measured it: given where the engine made it (`renderScript`, `ScriptSound`), not by `outputOf`. */
  readonly levels?: SoundLevels;
  readonly markers: readonly SoundMarker[];
  readonly regions: readonly SoundRegion[];
  readonly sampleRate: number;
  /** Its steps worth keeping between visits, one a sound at most, so that it is made again from there (`adoptStep`): each with its sound, `null` where the engine let go of it since. None where it takes a moment to make. */
  readonly slow?: readonly (SlowStep & { sound: AudioInstance | null })[];
}

/** What a script came to as it was made: its sound still open, to be disposed, and the steps of its chains worth keeping. */
interface ScriptMade extends Omit<Made, "slow"> {
  readonly slow?: SoundOutput["slow"];
}

let loading: Promise<Engine> | null = null;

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

/** audio.js loaded, and what each step it made is kept in. */
function loadEngine(): Promise<Engine> {
  loading ??= Promise.all([
    import("audio"),
    import("@audio/synth-chirp/audio"),
    import("@audio/synth-drum/audio"),
    import("@audio/synth-modal/audio"),
    import("@audio/synth-noise/audio"),
    import("@audio/synth-osc/audio"),
    import("@audio/synth-pluck/audio"),
    import("@audio/synth-rhythm/audio"),
    import("@audio/synth-sfx/audio"),
  ]).then(
    ([
      module,
      { chirp },
      { kick },
      { modal },
      { noise },
      { osc },
      { pluck },
      { rhythm },
      { sfx },
    ]) => {
      const { default: audio } = module;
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
      audio.import = async (spec) =>
        namedByExport(await (FAMILIES[spec]?.() ?? named(spec)));
      return { audio, kept: createKept(module, threads.wait) };
    }
  );
  return loading;
}

/**
 * audio.js, loaded the first time a sound is made, with its generators, which
 * a script calls on seconds of silence (`audio(2).pluck({ freq: 220 })`): a
 * tone, noise, a sweep, a pluck, a bell, a kick, a game sound and a click
 * track. Its other processors load with their family the first time one is
 * made (`FAMILIES`). A page that never makes a sound never loads it.
 */
export function loadAudio(): Promise<AudioJs> {
  return loadEngine().then(({ audio }) => audio);
}

/** What a script may not call: it edits a sound, it does not play, save or listen to it. */
const NOT_EDITS: ReadonlySet<string> = new Set([
  "constructor",
  "dispose",
  "encode",
  "off",
  "on",
  "pause",
  "plan",
  "play",
  "push",
  "read",
  "record",
  "resume",
  "save",
  "seek",
  "stat",
  "stop",
  "then",
]);

/** A call a script may make on a sound, as audio.js offers it: its name, and its parameters' names where audio.js says them. */
export interface SoundCallInfo {
  readonly name: string;
  readonly params: readonly string[];
}

/** A name a script writes a call by: a word, its later parts capitalized, as `pitchShift`. */
const CALL_NAME = /^[a-z][A-Za-z\d]*$/;

/**
 * The calls a script may make on a sound, as audio.js offers them: each op it
 * has, built in or a plugin's it loads when it is first called, by the name a
 * script writes it with, and its parameters' names where audio.js says them,
 * in the order of their names; none of its readings (`spectrum`, `loudness`),
 * which give a value and no sound. Loads audio.js, as making a sound does.
 */
export async function soundCalls(): Promise<readonly SoundCallInfo[]> {
  const audio = await loadAudio();
  const ops = audio as unknown as {
    fn: object;
    op?: (
      name: string
    ) => { hidden?: boolean; params?: readonly string[] } | undefined;
    stat?: (name: string) => unknown;
  };
  const calls: SoundCallInfo[] = [];
  for (const [name, { value }] of Object.entries(
    Object.getOwnPropertyDescriptors(ops.fn)
  )) {
    const made = ops.op?.(name);
    if (
      typeof value === "function" &&
      (value as { op?: unknown }).op !== null &&
      CALL_NAME.test(name) &&
      !NOT_EDITS.has(name) &&
      // What `enhance` was called: a script that has it is made, none is offered it.
      name !== "auto" &&
      // A reading of the sound, which gives a value and no sound.
      !ops.stat?.(name) &&
      !made?.hidden
    ) {
      calls.push({ name, params: made?.params ?? [] });
    }
  }
  return calls.toSorted((a, b) => a.name.localeCompare(b.name));
}

const isInstance = (value: unknown): value is AudioInstance =>
  typeof (value as AudioInstance | null)?.read === "function";

/** A value of the script as audio.js takes it: a sound made, the rest as it is. */
async function valueOf(
  engine: Engine,
  value: SoundValue | undefined,
  sources: SoundSources
): Promise<unknown> {
  if (isChain(value)) {
    return await chainOf(engine, value, sources);
  }
  if (Array.isArray(value)) {
    return await Promise.all(
      value.map((each) => valueOf(engine, each, sources))
    );
  }
  if (typeof value === "object" && value !== null) {
    const entries = await Promise.all(
      Object.entries(value).map(
        async ([key, each]) =>
          [key, await valueOf(engine, each as SoundValue, sources)] as const
      )
    );
    return Object.fromEntries(entries);
  }
  return value;
}

/** Each file's samples as a sound of audio.js, made once: what every chain that opens it starts from, so what its steps made is kept by the file. */
const opened = new WeakMap<SoundSamples, Promise<AudioInstance>>();

/**
 * The sound a chain starts from: a file's samples by its name, seconds of
 * silence, an address audio.js opens, or an empty sound. A file and silence
 * are named for what is kept of the steps made on them; an address, which
 * may change there, is not.
 */
async function sourceOf(
  engine: Engine,
  source: SoundValue | undefined,
  sources: SoundSources
): Promise<AudioInstance> {
  const { audio, kept } = engine;
  const named = typeof source === "string" ? sources[source] : undefined;
  if (named) {
    let root = opened.get(named);
    if (!root) {
      root = kept.open([...named.channels], named.sampleRate);
      opened.set(named, root);
    }
    return audio.from(await root);
  }
  if (typeof source === "number") {
    const silence = audio.from(source);
    kept.name(silence, `${source} s of silence`);
    return silence;
  }
  return typeof source === "string" ? audio(source) : audio();
}

/** The sound a chain makes: its source opened, then each call made on it; its `mark()` calls, where `marks` is given, held there apart from its edits. */
async function chainOf(
  engine: Engine,
  { calls, source }: SoundChain,
  sources: SoundSources,
  marks?: ChainMark[]
): Promise<AudioInstance> {
  let sound = await sourceOf(engine, source, sources);
  // The sounds the calls take are made first, all at once; the calls are made in turn.
  const taken = await Promise.all(
    calls.map(({ args }) =>
      Promise.all(args.map((arg) => valueOf(engine, arg, sources)))
    )
  );
  for (const [index, { name }] of calls.entries()) {
    const op = (sound as unknown as Record<string, unknown>)[name];
    if (NOT_EDITS.has(name) || name.startsWith("_")) {
      throw new Error(`A script edits a sound: ${name}() is not an edit.`);
    }
    if (typeof op !== "function") {
      throw new Error(`audio.js has no ${name}().`);
    }
    if (marks && name === "mark") {
      marks.push({ args: taken[index] ?? [], at: sound.edits.length });
    } else {
      const next: unknown = op.apply(sound, taken[index] ?? []);
      if (!isInstance(next)) {
        throw new Error(`${name}() gives no sound to go on from.`);
      }
      sound = next;
    }
  }
  // A sound with a recipe to land (`enhance`) is a thenable: given back by an async function, it would be waited for, the recipe planned here, with no progress told and no way to give it up. Without these, audio.js lands it as its step is made.
  Reflect.deleteProperty(sound, "then");
  Reflect.deleteProperty(sound, "catch");
  return sound;
}

/** A sound made to the end: never told to stop. */
const always = () => true;

/** How long what a chain made lasts, in seconds. */
const lengthOf = ({ channels, sampleRate }: Made) =>
  (channels[0]?.length ?? 0) / sampleRate;

/**
 * What a script comes to, each step rendered from what was kept of the steps
 * it shares with a script made before (`Kept`): one sound alone, or several
 * heard together, the others over the longest; null once `going()` says to
 * stop.
 */
async function madeOf(
  script: string | SoundScript,
  sources: SoundSources,
  going: () => boolean,
  progress: (part: number) => void = () => undefined
): Promise<ScriptMade | null> {
  const engine = await loadEngine();
  const { sounds } = typeof script === "string" ? readScript(script) : script;
  // Each sound's part made, then the mix's.
  const parts = sounds.map(() => 0);
  const shares = sounds.length > 1 ? sounds.length + 1 : 1;
  const tell = () =>
    progress(parts.reduce((sum, part) => sum + part, 0) / shares);
  const settled = await Promise.allSettled(
    sounds.map(async ({ chain }, index) => {
      const marks: ChainMark[] = [];
      const sound = await chainOf(engine, chain, sources, marks);
      try {
        return await engine.kept.make(sound, marks, going, (part) => {
          parts[index] = part;
          tell();
        });
      } finally {
        sound.dispose();
      }
    })
  );
  const made = settled.flatMap((each) =>
    each.status === "fulfilled" && each.value ? [each.value] : []
  );
  const failed = settled.find((each) => each.status === "rejected");
  if (failed || made.length < sounds.length) {
    for (const each of made) {
      each.sound.dispose();
    }
    if (failed) {
      throw failed.reason;
    }
    return null;
  }
  const [longest, ...others] = made.toSorted(
    (a, b) => lengthOf(b) - lengthOf(a)
  );
  if (!longest) {
    const empty = engine.audio();
    return {
      channels: [],
      markers: [],
      regions: [],
      sampleRate: empty.sampleRate,
      sound: empty,
    };
  }
  const slow = made.flatMap((each) => each.slow ?? []);
  if (others.length === 0) {
    return { ...longest, slow };
  }
  try {
    for (const other of others) {
      longest.sound.mix(other.sound, 0);
    }
    const mix = await engine.kept.make(longest.sound, [], going);
    return mix && { ...mix, slow: [...slow, ...(mix.slow ? [mix.slow] : [])] };
  } finally {
    for (const each of made) {
      each.sound.dispose();
    }
  }
}

/**
 * The one sound `script` makes, to play as it renders, before it is made
 * (`Kept.live`): null for several sounds, or where it must be made whole
 * first.
 */
async function liveOf(
  script: string,
  sources: SoundSources
): Promise<AudioInstance | null> {
  const engine = await loadEngine();
  const { sounds } = readScript(script);
  const [only] = sounds;
  if (!only || sounds.length > 1) {
    return null;
  }
  const marks: ChainMark[] = [];
  const sound = await chainOf(engine, only.chain, sources, marks);
  try {
    return await engine.kept.live(sound, marks);
  } finally {
    sound.dispose();
  }
}

/** The level in dB of an amplitude. */
const dbOf = (gain: number) =>
  gain > 0 ? 20 * Math.log10(gain) : Number.NEGATIVE_INFINITY;

/** Where the loudest sample of `channels` is, in seconds: in the block audio.js's `stats` say it is, read sample by sample. */
function peakAtOf(
  stats: AudioStats | undefined,
  channels: readonly Float32Array[],
  sampleRate: number
) {
  let block = 0;
  let channel = 0;
  let most = -1;
  for (const [index, lows] of (stats?.min ?? []).entries()) {
    const highs = stats?.max[index];
    for (const [at, low] of lows.entries()) {
      const size = Math.max(-low, highs?.[at] ?? 0);
      if (size > most) {
        most = size;
        block = at;
        channel = index;
      }
    }
  }
  const samples = channels[channel] ?? new Float32Array();
  const size = stats?.blockSize ?? samples.length;
  let at = block * size;
  let loudest = -1;
  for (
    let index = at;
    index < Math.min(samples.length, (block + 1) * size);
    index += 1
  ) {
    const each = Math.abs(samples[index] ?? 0);
    if (each > loudest) {
      loudest = each;
      at = index;
    }
  }
  return at / sampleRate;
}

/** The loudest sample of each block of a sound, across its channels, from audio.js's block stats. */
function blocksOf(stats: AudioStats | undefined) {
  const lows = stats?.min ?? [];
  const peaks = new Float32Array(lows[0]?.length ?? 0);
  for (const [channel, low] of lows.entries()) {
    const high = stats?.max[channel];
    for (let block = 0; block < peaks.length; block += 1) {
      peaks[block] = Math.max(
        peaks[block] as number,
        -(low[block] ?? 0),
        high?.[block] ?? 0
      );
    }
  }
  return { peaks, size: stats?.blockSize ?? 0 };
}

/** How what a chain made reads, from audio.js's stats of it. */
async function levelsOf({
  channels,
  sampleRate,
  sound,
}: Pick<Made, "channels" | "sampleRate" | "sound">): Promise<SoundLevels> {
  const all = channels.map((_, index) => index);
  const [loudness, peak, rms, each, correlation] = await Promise.all([
    sound.stat("loudness"),
    sound.stat("db"),
    sound.stat("rms"),
    sound.stat("rms", { channel: all }),
    all.length > 1 ? sound.stat("correlation") : null,
  ]);
  return {
    blocks: blocksOf(sound.stats),
    correlation,
    levels: [each].flat().map(dbOf),
    loudness: loudness as number,
    peak: peak as number,
    peakAt: peakAtOf(sound.stats, channels, sampleRate),
    rms: dbOf(rms as number),
  };
}

/** What a chain made, as a script's output, with how it reads where it has samples to read. */
const outputOfMade = async (made: ScriptMade): Promise<SoundOutput> => {
  const { channels, markers, regions, sampleRate, slow } = made;
  const length = channels[0]?.length ?? 0;
  return {
    channels,
    length,
    ...(length > 0 && { levels: await levelsOf(made) }),
    markers,
    regions,
    sampleRate,
    ...(slow?.length ? { slow } : {}),
  };
};

/**
 * The sound a script makes, its samples made: one alone, or several heard
 * together, the others over the longest. Each step renders from what was
 * kept of the steps it shares with a script made before, and is kept in
 * turn, within a bound, so a script changed renders from the first step it
 * changes.
 */
export async function soundOf(
  script: string | SoundScript,
  sources: SoundSources = {}
): Promise<AudioInstance> {
  // Never told to stop, it comes to a sound.
  const made = (await madeOf(script, sources, always)) as ScriptMade;
  return made.sound;
}

/** What a sound comes to, its edits made: its marks are placed once it is read. */
export async function outputOf(sound: AudioInstance): Promise<SoundOutput> {
  const read = await sound.read();
  const channels = (Array.isArray(read) ? read : [read]) as Float32Array[];
  return {
    channels,
    length: channels[0]?.length ?? 0,
    markers: sound.markers.map(({ label = "", time }) => ({ label, time })),
    regions: sound.regions.map(({ at, duration, label = "" }) => ({
      at,
      duration,
      label,
    })),
    sampleRate: sound.sampleRate,
  };
}

/**
 * What a script comes to: its samples, as audio.js makes them, from what
 * was kept of the steps it shares with a script made before. The samples are
 * those kept: read them, never write into them.
 */
export async function renderScript(
  script: string | SoundScript,
  sources: SoundSources = {}
): Promise<SoundOutput> {
  // Never told to stop, it comes to a sound.
  const made = (await madeOf(script, sources, always)) as ScriptMade;
  try {
    return await outputOfMade(made);
  } finally {
    made.sound.dispose();
  }
}

/**
 * Takes what a step came to at a visit before (an output's `slow`, its
 * samples with it) as if this page had just made it: a script that has the
 * step, on the same samples, is made from there. One that no script has is
 * never read, and let go in its turn.
 */
export async function adoptStep(step: SlowStep & SoundSamples): Promise<void> {
  const { kept } = await loadEngine();
  await kept.adopt(step);
}

/** An edit as audio.js plans it: its op's name and its settings. */
export type PlannedEdit = readonly [string, Readonly<Record<string, unknown>>];

/** An op as audio.js holds it: its parameters' names, and how it plans what it makes from a sound's block stats. */
interface PlanningOp {
  readonly params?: readonly string[];
  readonly resolve?: (context: Record<string, unknown>) => unknown;
}

/** A call's values by its op's parameters' names: its numbers and words in their order, then the options it ends with. */
function namedOf(params: readonly string[], args: readonly SoundValue[]) {
  const named: Record<string, unknown> = {};
  let place = 0;
  for (const arg of args) {
    if (typeof arg === "number" || typeof arg === "string") {
      const name = params[place];
      if (name) {
        named[name] = arg;
      }
      place += 1;
    } else if (
      typeof arg === "object" &&
      arg !== null &&
      !Array.isArray(arg) &&
      !isChain(arg)
    ) {
      Object.assign(named, arg);
    }
  }
  return named;
}

/** What an op's planning gave, as edits: one, several, or none where it leaves the sound as it is. */
function editsOf(planned: unknown): readonly PlannedEdit[] {
  if (!Array.isArray(planned)) {
    return [];
  }
  const [first] = planned;
  return typeof first === "string"
    ? [planned as unknown as PlannedEdit]
    : (planned as PlannedEdit[]).filter(
        (each) => Array.isArray(each) && typeof each[0] === "string"
      );
}

/**
 * What audio.js makes of `call` on the one sound `script` makes, before it
 * renders it: the edits its op plans from the block stats measured as the
 * sound was made, as a trim comes to a crop and a normalize to a gain; none
 * where it leaves the sound as it is. `null` for an op that plans nothing
 * ahead, for several sounds, or for a script that fails.
 */
export async function plannedOf(
  script: string,
  call: { readonly args: readonly SoundValue[]; readonly name: string },
  sources: SoundSources = {}
): Promise<readonly PlannedEdit[] | null> {
  const { audio } = await loadEngine();
  const op = (
    audio as unknown as { op: (name: string) => PlanningOp | undefined }
  ).op(call.name);
  if (!op?.resolve || readScript(script).sounds.length !== 1) {
    return null;
  }
  const made = await madeOf(script, sources, always).catch(() => null);
  if (!made) {
    return null;
  }
  try {
    const { sound } = made;
    return editsOf(
      op.resolve({
        ...namedOf(op.params ?? [], call.args),
        final: true,
        sampleRate: sound.sampleRate,
        stats: sound.stats,
        totalDuration: sound.duration,
      })
    );
  } finally {
    made.sound.dispose();
  }
}

/**
 * What the steps a script `after` has past the script `before` change,
 * alone: the sound `after` makes less the sound `before` makes, sample for
 * sample, from what was kept of each, so where both were kept nothing is
 * rendered. Where the two do not line up, why not: another length, other
 * channels or another rate.
 */
export async function differenceOf(
  after: string,
  before: string,
  sources: SoundSources = {}
): Promise<SoundSamples | { why: string }> {
  const [made, was] = await Promise.all([
    renderScript(after, sources),
    renderScript(before, sources),
  ]);
  if (made.length !== was.length) {
    return { why: "changes the length" };
  }
  if (
    made.channels.length !== was.channels.length ||
    made.sampleRate !== was.sampleRate
  ) {
    return { why: "changes the channels" };
  }
  return {
    channels: made.channels.map((channel, index) => {
      const other = was.channels[index] as Float32Array;
      const left = new Float32Array(channel.length);
      for (let at = 0; at < channel.length; at += 1) {
        left[at] = (channel[at] as number) - (other[at] as number);
      }
      return left;
    }),
    sampleRate: made.sampleRate,
  };
}

/** How long a sound taken over plays on under the one taking over, in milliseconds: past audio.js's crossfade. */
const HANDOVER = 250;

/** How long a run takes, in milliseconds, before what plays goes on as its script makes it, as it renders. */
const FOLLOW = 120;

/** The events a sound passes on from what audio.js plays. */
const PLAYED = ["ended", "pause", "play", "timeupdate"] as const;

/**
 * One sound as a script makes it, as audio.js's `<audio-sound>` is, with no
 * element and nothing to serve: the script run by audio.js on the page,
 * played on the context `context` gives, and its samples for a picture. Once
 * it has run, a change to its script runs it again, and what plays gives way
 * to the new sound where it is: at once, as it renders (`follow`), where a
 * run takes a moment, then as it was made. It is a player as a media element
 * is (`play`, `pause`, `time`, `playing`, `duration`, and their events), so a
 * transport reads it through `playerOf`; `making` is how much of a run is
 * made, told by its event `making`.
 */
export class ScriptSound extends EventTarget {
  readonly #context: (() => AudioContext | null) | undefined;
  readonly #sources: SoundSources;
  #disposed = false;
  #error = "";
  #follows = 0;
  #making: number | null = null;
  #muted = false;
  #output: SoundOutput | null = null;
  #pending: {
    run: Promise<SoundOutput | null>;
    script: string;
    turn: number;
  } | null = null;
  #runs = 0;
  #script: string;
  #sound: AudioInstance | null = null;
  #stops: (() => void)[] = [];
  #time = 0;

  constructor(
    options: {
      /** The context it plays on: the page's own, which it never closes. Left out, audio.js makes one. */
      context?: () => AudioContext | null;
      /** Its script; `script` sets another. */
      script?: string;
      sources?: SoundSources;
    } = {}
  ) {
    super();
    this.#context = options.context;
    this.#script = options.script ?? "";
    this.#sources = options.sources ?? {};
  }

  /** How long it is, in seconds; 0 till it has run. */
  get duration() {
    const output = this.#output;
    return output?.sampleRate ? output.length / output.sampleRate : 0;
  }

  /** What went wrong the last time it ran, or `""`. */
  get error() {
    return this.#error;
  }

  /** What it came to, `null` till it has run. */
  get output() {
    return this.#output;
  }

  /** How much of the script is made, from 0 to 1, while a run makes it: `null` while none does. */
  get making() {
    return this.#making;
  }

  /** Whether it is muted, its volume kept, as a media element's `muted`: the sound that takes over at the next run keeps it. Told by the event `volumechange`. */
  get muted() {
    return this.#muted;
  }

  set muted(on: boolean) {
    if (on === this.#muted) {
      return;
    }
    this.#muted = on;
    if (this.#sound) {
      this.#sound.muted = on;
    }
    this.#tell("volumechange");
  }

  /** Whether it is playing now: audio.js's sound keeps `playing` through a pause, which `paused` says. */
  get playing() {
    const sound = this.#sound;
    return Boolean(sound?.playing && !sound.paused);
  }

  get script() {
    return this.#script;
  }

  set script(next: string) {
    if (next === this.#script) {
      return;
    }
    this.#script = next;
    if (this.#output) {
      queueMicrotask(() => {
        this.run().catch(() => undefined);
      });
    }
  }

  /** Where it is, in seconds. Set it to go there. */
  get time() {
    return this.playing ? (this.#sound?.currentTime ?? 0) : this.#time;
  }

  /** Paused, it goes there as it plays again. */
  set time(seconds: number) {
    this.#time = Math.min(Math.max(0, seconds), this.duration);
    if (this.playing) {
      this.#sound?.seek(this.#time);
    }
    this.#tell("timeupdate");
  }

  dispose() {
    this.#disposed = true;
    this.#runs += 1;
    this.#follows += 1;
    this.#hold(null);
  }

  pause() {
    const sound = this.#sound;
    if (sound && this.playing) {
      this.#time = sound.currentTime;
      sound.pause();
    }
  }

  /** Plays from where it is, the script run first where it has not: paused, it goes on from there. */
  async play() {
    const context = this.#context?.() ?? null;
    // Resumed in the gesture that asked for sound, before anything is awaited.
    context?.resume().catch(() => undefined);
    if (!this.#sound) {
      await this.run();
    }
    const sound = this.#sound;
    if (!sound || this.playing) {
      return;
    }
    const audio = await loadAudio();
    if (context && audio.context !== context) {
      audio.context = context;
    }
    sound.play({ at: this.#time >= this.duration ? 0 : this.#time });
  }

  /**
   * Plays `script` where it plays, at once, as audio.js renders it just
   * ahead of it: its steps from what was kept of those before the first that
   * changed, a step that measures what it takes (a normalize) as it last
   * came to, until a run makes it whole. Nothing where it does not play, for
   * several sounds, or where a step ahead reads the whole sound: then it is
   * heard once it is made. Whether it plays so.
   */
  async follow(script = this.#script): Promise<boolean> {
    if (!this.playing) {
      return false;
    }
    this.#follows += 1;
    const turn = this.#follows;
    const live = await liveOf(script, this.#sources).catch(() => null);
    // A script followed after this one, or one made meanwhile, plays in its place.
    if (!live || turn !== this.#follows || !this.playing) {
      live?.dispose();
      return false;
    }
    this.#hold(live);
    return true;
  }

  /** Runs the script as it is now: what it comes to, or `null` where it failed or another run took its place. */
  run(): Promise<SoundOutput | null> {
    const script = this.#script;
    if (this.#pending?.script === script) {
      return this.#pending.run;
    }
    this.#runs += 1;
    const turn = this.#runs;
    // A run that takes a moment: what plays goes on as the script makes it meanwhile.
    const following = setTimeout(() => {
      if (turn === this.#runs) {
        this.follow(script).catch(() => undefined);
      }
    }, FOLLOW);
    this.#tellMaking(0);
    const run = (async () => {
      try {
        const going = () => turn === this.#runs && !this.#disposed;
        const made = await madeOf(script, this.#sources, going, (part) => {
          if (going()) {
            this.#tellMaking(part);
          }
        });
        if (!(made && going())) {
          made?.sound.dispose();
          return null;
        }
        const output = await outputOfMade(made);
        if (!going()) {
          made.sound.dispose();
          return null;
        }
        this.#error = "";
        this.#output = output;
        this.#follows += 1;
        this.#hold(made.sound);
        this.#tell("run");
        this.#tell("change");
        return output;
      } catch (error) {
        if (turn === this.#runs) {
          this.#error = error instanceof Error ? error.message : String(error);
          this.#tell("error");
        }
        return null;
      } finally {
        clearTimeout(following);
        if (this.#pending?.turn === turn) {
          this.#pending = null;
        }
        if (turn === this.#runs) {
          this.#tellMaking(null);
        }
      }
    })();
    this.#pending = { run, script, turn };
    return run;
  }

  /**
   * Plays `samples` in place of what the script makes, until it runs again:
   * where the sound before played, they take over there, as a run's sound
   * does. What they come to, read as a run reads its output; `null` where a
   * run took their place first.
   */
  async hear({
    channels,
    sampleRate,
  }: SoundSamples): Promise<SoundOutput | null> {
    this.#runs += 1;
    const turn = this.#runs;
    // The script's next run is made again: the samples took its place.
    this.#pending = null;
    const { kept } = await loadEngine();
    const sound = await kept.open([...channels], sampleRate);
    if (turn !== this.#runs || this.#disposed) {
      sound.dispose();
      return null;
    }
    const output = await outputOfMade({
      channels: [...channels],
      markers: [],
      regions: [],
      sampleRate,
      sound,
    });
    if (turn !== this.#runs || this.#disposed) {
      sound.dispose();
      return null;
    }
    this.#error = "";
    this.#output = output;
    this.#follows += 1;
    this.#hold(sound);
    this.#tell("run");
    this.#tell("change");
    return output;
  }

  /** Plays `next` from now on: where the one before played, it takes over there. */
  #hold(next: AudioInstance | null) {
    const previous = this.#sound;
    for (const stop of this.#stops) {
      stop();
    }
    this.#stops = [];
    this.#sound = next;
    if (next) {
      next.muted = this.#muted;
      this.#stops = PLAYED.map((type) => {
        const tell = () => {
          if (type !== "timeupdate" && this.#sound === next) {
            this.#time = next.currentTime;
          }
          this.#tell(type);
        };
        next.on(type, tell);
        return () => next.off(type, tell);
      });
      this.#time = Math.min(this.#time, this.duration);
    }
    if (next && previous?.playing) {
      next.play({ from: previous });
      setTimeout(() => previous.dispose(), HANDOVER);
    } else {
      previous?.dispose();
    }
  }

  /** How much is made, told as it grows by a hundredth, and as it is done. */
  #tellMaking(part: number | null) {
    const was = this.#making;
    if (
      part === was ||
      (part !== null && was !== null && Math.abs(part - was) < 0.01)
    ) {
      return;
    }
    this.#making = part;
    this.#tell("making");
  }

  #tell(type: string) {
    this.dispatchEvent(new Event(type));
  }
}
