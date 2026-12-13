import type { AudioInstance } from "audio";
import {
  isChain,
  readScript,
  type SoundChain,
  type SoundScript,
  type SoundValue,
} from "./script";

type AudioJs = typeof import("audio").default;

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

/** What a script came to: its samples, a channel each, and how many there are of each; the moments and stretches its `mark()` steps marked, by time. */
export interface SoundOutput {
  readonly channels: Float32Array[];
  readonly length: number;
  readonly markers: readonly SoundMarker[];
  readonly regions: readonly SoundRegion[];
  readonly sampleRate: number;
}

let loading: Promise<AudioJs> | null = null;

/**
 * Where audio.js loads each family of its processors from, as a bundler sees
 * it: audio.js imports a family by its name the first time one of its
 * processors is made (`compressor()` loads `@audio/dynamics/audio`), a name no
 * bundle follows, so a page could not make it. Its neural ones are the page's
 * to install, as audio.js says when one is called.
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

/**
 * audio.js, loaded the first time a sound is made, with its generators, which
 * a script calls on seconds of silence (`audio(2).pluck({ freq: 220 })`): a
 * tone, noise, a sweep, a pluck, a bell, a kick, a game sound and a click
 * track. Its other processors load with their family the first time one is
 * made (`FAMILIES`). A page that never makes a sound never loads it.
 */
export function loadAudio(): Promise<AudioJs> {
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
      { default: audio },
      { chirp },
      { kick },
      { modal },
      { noise },
      { osc },
      { pluck },
      { rhythm },
      { sfx },
    ]) => {
      audio.use(chirp, kick, modal, noise, osc, pluck, rhythm, sfx);
      const named = audio.import;
      audio.import = (spec) => FAMILIES[spec]?.() ?? named(spec);
      return audio;
    }
  );
  return loading;
}

/** What a script may not call: it edits a sound, it does not play, save or listen to it. */
const NOT_EDITS: ReadonlySet<string> = new Set([
  "constructor",
  "dispose",
  "encode",
  "off",
  "on",
  "pause",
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
  audio: AudioJs,
  value: SoundValue | undefined,
  sources: SoundSources
): Promise<unknown> {
  if (isChain(value)) {
    return await chainOf(audio, value, sources);
  }
  if (Array.isArray(value)) {
    return await Promise.all(
      value.map((each) => valueOf(audio, each, sources))
    );
  }
  if (typeof value === "object" && value !== null) {
    const entries = await Promise.all(
      Object.entries(value).map(
        async ([key, each]) =>
          [key, await valueOf(audio, each as SoundValue, sources)] as const
      )
    );
    return Object.fromEntries(entries);
  }
  return value;
}

/** The sound a chain makes: its source opened, then each call made on it. */
async function chainOf(
  audio: AudioJs,
  { calls, source }: SoundChain,
  sources: SoundSources
): Promise<AudioInstance> {
  const named = typeof source === "string" ? sources[source] : undefined;
  let sound: AudioInstance;
  if (named) {
    sound = audio.from([...named.channels], {
      sampleRate: named.sampleRate,
    });
  } else if (typeof source === "number") {
    sound = audio.from(source);
  } else if (typeof source === "string") {
    sound = audio(source);
  } else {
    sound = audio();
  }
  // The sounds the calls take are made first, all at once; the calls are made in turn.
  const taken = await Promise.all(
    calls.map(({ args }) =>
      Promise.all(args.map((arg) => valueOf(audio, arg, sources)))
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
    const next: unknown = op.apply(sound, taken[index] ?? []);
    if (!isInstance(next)) {
      throw new Error(`${name}() gives no sound to go on from.`);
    }
    sound = next;
  }
  return sound;
}

/** The sound a script makes: one alone, or several heard together, the others over the longest. */
export async function soundOf(
  script: string | SoundScript,
  sources: SoundSources = {}
): Promise<AudioInstance> {
  const audio = await loadAudio();
  const { sounds } = typeof script === "string" ? readScript(script) : script;
  const made = await Promise.all(
    sounds.map(({ chain }) => chainOf(audio, chain, sources))
  );
  await Promise.all(made.map((sound) => sound.ready));
  const [longest, ...others] = made.toSorted((a, b) => b.duration - a.duration);
  if (!longest) {
    return audio();
  }
  for (const other of others) {
    longest.mix(other, 0);
  }
  return longest;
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

/** What a script comes to: its samples, as audio.js makes them. */
export async function renderScript(
  script: string | SoundScript,
  sources: SoundSources = {}
): Promise<SoundOutput> {
  const sound = await soundOf(script, sources);
  try {
    return await outputOf(sound);
  } finally {
    sound.dispose();
  }
}

/** How long a sound taken over plays on under the one taking over, in milliseconds: past audio.js's crossfade. */
const HANDOVER = 250;

/** The events a sound passes on from what audio.js plays. */
const PLAYED = ["ended", "pause", "play", "timeupdate"] as const;

/**
 * One sound as a script makes it, as audio.js's `<audio-sound>` is, with no
 * element and nothing to serve: the script run by audio.js on the page,
 * played on the context `context` gives, and its samples for a picture. Once
 * it has run, a change to its script runs it again, and what plays gives way
 * to the new sound where it is. It is a player as a media element is (`play`,
 * `pause`, `time`, `playing`, `duration`, and their events), so a transport
 * reads it through `playerOf`.
 */
export class ScriptSound extends EventTarget {
  readonly #context: (() => AudioContext | null) | undefined;
  readonly #sources: SoundSources;
  #disposed = false;
  #error = "";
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

  /** Runs the script as it is now: what it comes to, or `null` where it failed or another run took its place. */
  run(): Promise<SoundOutput | null> {
    const script = this.#script;
    if (this.#pending?.script === script) {
      return this.#pending.run;
    }
    this.#runs += 1;
    const turn = this.#runs;
    const run = (async () => {
      try {
        const sound = await soundOf(script, this.#sources);
        const output = await outputOf(sound);
        if (turn !== this.#runs || this.#disposed) {
          sound.dispose();
          return null;
        }
        this.#error = "";
        this.#output = output;
        this.#hold(sound);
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
        if (this.#pending?.turn === turn) {
          this.#pending = null;
        }
      }
    })();
    this.#pending = { run, script, turn };
    return run;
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

  #tell(type: string) {
    this.dispatchEvent(new Event(type));
  }
}
