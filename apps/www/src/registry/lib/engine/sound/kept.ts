import type { AudioInstance, AudioStats, EditOp } from "audio";
import type { StageWorkers } from "./stage-worker";
import type { Wait, Waited } from "./threads";

type AudioModule = typeof import("audio");

/** What audio.js says of an op: whether it reads the whole sound, prepares for it, plans what it does from it (a recipe), or measures it before it renders. */
interface Op {
  readonly prepare?: unknown;
  readonly recipe?: unknown;
  readonly resolve?: unknown;
  readonly whole?: unknown;
}

/** The ops as audio.js holds them, and how it loads a plugin's by its name. */
interface Ops {
  readonly op: (name: string) => Op | undefined;
  readonly plugins?: Readonly<Record<string, unknown>>;
  readonly use: (name: string) => Promise<unknown>;
}

/** What a step that measures the sound it takes last came to, in dB: how much louder it left it, and its loudest sample then. */
interface Measured {
  readonly gain: number;
  readonly peak: number;
}

/** What measures a sound's block stats as its blocks pass, as audio.js's own stores measure what they write (`audio.statSession`). */
interface StatSession {
  done: () => AudioStats;
  page: (block: Float32Array[]) => unknown;
}

/** A `mark()` a chain makes, held apart from its edits, so that what each step made is kept by the edits alone: what it was given, and how many edits come before it. */
export interface ChainMark {
  readonly args: readonly unknown[];
  readonly at: number;
}

/** A moment a chain marked, where it stands, in seconds. */
interface Moment {
  label: string;
  time: number;
}

/** A stretch a chain marked, where it stands, in seconds. */
interface Stretch {
  at: number;
  duration: number;
  label: string;
}

/** A stage of a chain: its edits, and the marks made among them, each by how many of those edits come before it. */
interface Stage {
  readonly edits: readonly EditOp[];
  readonly marks: readonly ChainMark[];
}

/** What a stage came to: its samples and their block stats, where its marks stand, and how long it worked, in milliseconds. */
export interface Rendered {
  readonly busy: number;
  readonly channels: Float32Array[];
  readonly markers: Moment[];
  readonly regions: Stretch[];
  readonly sampleRate: number;
  readonly stats: AudioStats | undefined;
}

/** A sound's samples as a Worker takes them. */
interface SentSound {
  readonly channels: Float32Array[];
  readonly sampleRate: number;
}

/** A stage as a Worker takes it: the sound it is made on, with its marks, and its edits, the sounds they take apart from them. */
export interface SentStage extends SentSound, Stage {
  readonly markers: Moment[];
  readonly regions: Stretch[];
  /** The sounds the edits take, each with the edit that takes it, by its place, and the option it is given by. */
  readonly sounds: readonly (SentSound & {
    readonly edit: number;
    readonly option: string;
  })[];
}

/** What a step's output is, beside its samples. */
interface StepOutput {
  /** Where the marks made before it stand on it, in seconds. */
  readonly markers: Moment[];
  /** The marks made before it, as the chain wrote them: an output is a start only for a chain that marks the same. */
  readonly marks: string;
  /** How long the slowest step up to it took to render, in milliseconds. */
  readonly most: number;
  readonly regions: Stretch[];
}

/** A step worth keeping past the page, as what follows the last one before it took over `SLOW` to make: all but its samples, for `Kept.adopt`. */
export interface SlowStep extends StepOutput {
  /** What it is kept by: what it starts from and the edits up to it, as audio.js writes them, the same at any visit. */
  readonly key: string;
}

/** What a chain came to: its samples, a channel each, where its marks stand, in seconds, and a sound of its own over the samples, to play and to dispose. */
export interface Made {
  /** Its samples, the very ones kept: read them, never write into them. */
  readonly channels: Float32Array[];
  readonly markers: readonly Moment[];
  readonly regions: readonly Stretch[];
  readonly sampleRate: number;
  /** The last of its steps worth keeping past the page, with what it came to: `null` where that was let go of since. */
  readonly slow?: (SlowStep & { sound: AudioInstance | null }) | undefined;
  readonly sound: AudioInstance;
}

/** What is kept with a step's output, beside its sound. */
interface StepMeta extends StepOutput {
  /** The samples the sound kept plays, while it is kept in memory: none for one kept in a file, which its sound reads. */
  readonly channels?: Float32Array[];
  /** The last step up to it worth keeping past the page, itself where it is. */
  readonly slow?: SlowStep | undefined;
  /** How long it took to make from there, or from the chain's start, in milliseconds. */
  readonly work: number;
}

/** A step's output kept: its sound, and what is kept with it. */
interface Found {
  meta: StepMeta;
  sound: AudioInstance;
}

/** One chain made: the sound it is at, the stages left, what the slowest step up to it took. */
interface Making {
  current: AudioInstance;
  readonly ends: readonly number[];
  readonly going: () => boolean;
  kept: Found | null;
  readonly keys: readonly string[];
  readonly marks: readonly ChainMark[];
  most: number;
  next: number;
  /** Says how much of it is made, from 0 to 1. */
  readonly progress: (part: number) => void;
  /** What each stage left is taken to take, a share of them all. */
  readonly shares: readonly number[];
  readonly sound: AudioInstance;
}

/** A step being made: whether each chain that waits for it still wants it, how much is made told to each, and what it comes to, `null` once none wants it. */
interface Flight {
  readonly made: Promise<Found | null>;
  readonly tells: Set<(part: number) => void>;
  readonly wants: Set<() => boolean>;
}

/** What each step made at the last runs, kept within 256 MiB, the least lately used let go first. */
const RECENT = 2 ** 28;
/** A step's output of more bytes than this, 8 MiB (22 s of stereo at 48 kHz), is kept in the browser's files, not in memory. */
const LONG = 2 ** 23;
/** What the steps of long sounds made, kept in the browser's files within 1 GiB, the oldest let go first. */
const FILED = 2 ** 30;
/** The folder of a page's files of steps, at the root of its storage, starts so; its lock has the same name. */
const STEPS = "audio-steps-";
/** What the slowest step of a chain made, kept within 128 MiB, so an edit after it renders from there. */
const COSTLY = 2 ** 27;
/** How long a sound renders before the page takes a turn, in milliseconds: a frame drawn, a key typed. */
const SLICE = 8;
/** The most work a sound played as it renders may take, in milliseconds a second of it: a quarter of the time it plays, so it never runs dry. */
const LIVE_WORK = 250;
/** How long a chain may take to be made again at another visit, in milliseconds: a step past that is worth keeping. */
const SLOW = 5000;
/** What a step is taken to take to render before it has, in milliseconds a second of sound: the progress's share. */
const GUESS = 10;
/** The frames of a file measured between two looks at the clock. */
const PART = 2 ** 16;

/** A turn of the page's loop, a message posted to itself: a timer would wait 4 ms once nested. */
const turn = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });

/** Where a page keeps what the steps of long sounds made: a folder of the browser's files of its own, let go of once it is closed, or memory where there are none. */
function filesOf(audio: AudioModule["default"]) {
  // Not a random UUID: a page not served over HTTPS has none to give.
  const name = `${STEPS}${crypto.getRandomValues(new Uint32Array(4)).join("-")}`;
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  // Held while the page is open: a folder whose lock no page holds is one a page closed left.
  locks
    ?.request(name, () => new Promise<never>(() => undefined))
    .catch(() => undefined);
  sweep(name).catch(() => undefined);
  return audio.store(name, { max: FILED });
}

/** Lets go of the folders of steps that pages closed left, `own` aside. */
async function sweep(own: string) {
  if (
    typeof navigator === "undefined" ||
    !(navigator.locks && navigator.storage?.getDirectory)
  ) {
    return;
  }
  // The types a project of Next.js has say nothing of the names in a folder (`dom.asynciterable`).
  const root =
    (await navigator.storage.getDirectory()) as FileSystemDirectoryHandle & {
      keys: () => AsyncIterable<string>;
    };
  const left: string[] = [];
  for await (const name of root.keys()) {
    if (name.startsWith(STEPS) && name !== own) {
      left.push(name);
    }
  }
  await Promise.all(
    left.map((name) =>
      navigator.locks.request(name, { ifAvailable: true }, (held) =>
        held ? root.removeEntry(name, { recursive: true }) : undefined
      )
    )
  );
}

/** Work given way to the page: a turn of its loop once `SLICE` ms of it have passed, and how long it worked. */
function pacing(going: () => boolean) {
  let since = performance.now();
  let busy = 0;
  return {
    /** How long it has worked, in milliseconds, the turns it gave left out. */
    busy: () => busy + performance.now() - since,
    /** Gives the page a turn where it is time to: false once `going()` says to stop. */
    async go() {
      const now = performance.now();
      if (now - since <= SLICE) {
        return true;
      }
      busy += now - since;
      await turn();
      since = performance.now();
      return going();
    },
  };
}

/** `channels`, `width` of them, with room for `size` samples each, their first `length` kept. */
const roomy = (
  channels: readonly Float32Array[],
  width: number,
  size: number,
  length: number
) =>
  Array.from({ length: width }, (_, index) => {
    const more = new Float32Array(size);
    more.set(channels[index]?.subarray(0, length) ?? []);
    return more;
  });

/** How many calls for jobs a declip makes of a sound, the one op that makes any: for each channel, two a piece of 28 s, its ways to rebuild it compared, then the best taken. */
const callsOf = ({ channels, length, sampleRate }: AudioInstance) =>
  2 * channels * Math.max(1, Math.ceil((length / sampleRate - 4) / 28)) || 1;

/** A sound's blocks: its first waited for, since an op that prepares for its sound does all of its work before it; none once that is given up. */
async function* blocksOf(sound: AudioInstance, wait: Wait, waited: Waited) {
  const blocks = sound[Symbol.asyncIterator]();
  const first = await wait(blocks.next(), waited);
  if (first && !first.done) {
    yield first.value;
    yield* blocks;
  }
}

/** A sound's samples, rendered a block at a time into room for as many as audio.js plans, the page taking its turns, how long that took, and their block stats where `measured` measures them as they pass; null once `going()` says to stop. */
async function samplesOf(
  sound: AudioInstance,
  wait: Wait,
  waited: Waited,
  measured?: StatSession
) {
  const { going, told } = waited;
  const pace = pacing(going);
  let channels: Float32Array[] = [];
  let length = 0;
  for await (const block of blocksOf(sound, wait, waited)) {
    const size = block[0]?.length ?? 0;
    if (length + size > (channels[0]?.length ?? -1)) {
      // Its length is planned once its edits have loaded, by the first block.
      channels = roomy(
        channels,
        block.length,
        Math.max(sound.length, 2 * length, length + size),
        length
      );
    }
    for (const [index, channel] of channels.entries()) {
      channel.set(block[index] ?? block[0] ?? [], length);
    }
    measured?.page(block);
    length += size;
    told(Math.min(1, length / Math.max(1, sound.length)));
    if (!(await pace.go())) {
      return null;
    }
  }
  if (length === 0 && !going()) {
    return null;
  }
  const samples =
    channels.length === 0
      ? roomy([], sound.channels, 0, 0)
      : channels.map((channel) =>
          channel.length === length ? channel : channel.slice(0, length)
        );
  if (length === 0) {
    // A sound of no length is measured as audio.js measures one: each stat there, empty.
    measured?.page(samples);
  }
  return {
    busy: pace.busy(),
    channels: samples,
    stats: measured?.done(),
  };
}

/**
 * The counts of edits a chain's output is kept after: each step alone, but a
 * copy or a cut with the pastes that read it, which audio.js renders
 * together. The last is the count of them all.
 */
export function stagesOf(edits: readonly EditOp[]) {
  const joined = new Set<number>();
  let clipboard = -1;
  for (const [index, [type]] of edits.entries()) {
    if (type === "copy" || type === "cut") {
      clipboard = index;
    } else if (type === "paste" && clipboard >= 0) {
      for (let count = clipboard + 1; count <= index; count += 1) {
        joined.add(count);
      }
    }
  }
  return Array.from({ length: edits.length }, (_, index) => index + 1).filter(
    (count) => !joined.has(count)
  );
}

/** The marks a chain makes before its `count`-th edit, as written: what an output kept is a start for. */
const markedBefore = (marks: readonly ChainMark[], count: number) =>
  JSON.stringify(
    marks.filter(({ at }) => at < count).map(({ args, at }) => [at, args])
  );

/** Makes on `sound` the marks a chain makes after its `count`-th edit. */
function mark(
  sound: AudioInstance,
  marks: readonly ChainMark[],
  count: number
) {
  for (const { args, at } of marks) {
    if (at === count) {
      sound.mark(...(args as Parameters<AudioInstance["mark"]>));
    }
  }
}

/** Whether an op reads the whole of its sound before it gives any of its own, and holds the thread it runs on all that time. */
const readsWhole = (op: Op | undefined) =>
  Boolean(op?.whole || op?.prepare || op?.recipe);

/** Whether a value an edit takes is a sound of audio.js. */
const isSound = (value: unknown): value is AudioInstance =>
  Boolean((value as AudioInstance | null)?.pages);

/** Where `sound`'s marks stand, in seconds, as audio.js placed them. */
const marksOn = (sound: AudioInstance) => ({
  markers: sound.markers.map(({ label = "", time }) => ({ label, time })),
  regions: sound.regions.map(({ at, duration, label = "" }) => ({
    at,
    duration,
    label,
  })),
});

/** What a sound is known by at any visit: a digest of its block stats, which a change of its samples changes. None on a page the browser gives no digests, one not served over HTTPS. */
async function digestOf(stats: AudioStats, sampleRate: number) {
  const { blockSize, energy, length = 0, max, min, ms } = stats;
  const measured = [min, max, ms, energy].flat() as Float32Array<ArrayBuffer>[];
  const bytes = await new Blob([
    `${[sampleRate, blockSize, length, min.length]}`,
    ...measured,
  ]).arrayBuffer();
  const digest = await crypto.subtle?.digest("SHA-256", bytes);
  return digest
    ? Array.from(new Uint8Array(digest, 0, 16), (byte) =>
        byte.toString(16).padStart(2, "0")
      ).join("")
    : null;
}

/** What each step made, kept, as `createKept` gives it. */
export interface Kept {
  /** Takes what a step came to at another visit (`Made.slow`) as if this page had just made it: a chain that has the step is made from there. */
  readonly adopt: (
    step: SlowStep & {
      channels: readonly Float32Array[];
      sampleRate: number;
    }
  ) => Promise<void>;
  /**
   * `sound` to play as it renders, before it is made: from what was kept
   * of the longest start it shares with a chain made before, each step after
   * it as it is written, a step that measures the sound it takes (a
   * normalize) by what it last came to; null where a step ahead reads the
   * whole sound, or where it would render too slowly to play.
   */
  readonly live: (
    sound: AudioInstance,
    marks: readonly ChainMark[]
  ) => Promise<AudioInstance | null>;
  /**
   * What `sound` comes to, its `marks` made where they stand among its
   * edits: from what was kept of the longest start it shares with a chain
   * made before, each step after it rendered in turn and kept, `progress`
   * told how much is made, from 0 to 1; null once `going()` says to stop.
   */
  readonly make: (
    sound: AudioInstance,
    marks: readonly ChainMark[],
    going: () => boolean,
    progress?: (part: number) => void
  ) => Promise<Made | null>;
  /** What a stage a page sent comes to, in the Worker it sent it to, `told` how much of it is made. */
  readonly makeSent: (
    stage: SentStage,
    told: (part: number) => void
  ) => Promise<Rendered | null>;
  /** Names a sound chains start from, as what is kept knows it: by the same name, the same samples. A sound with no name keeps nothing of its steps. */
  readonly name: (sound: AudioInstance, name: string) => void;
  /** A sound over a file's `channels`, measured a part at a time, the page taking its turns, and named by what they are: what the chains that open the file start from. */
  readonly open: (
    channels: Float32Array[],
    sampleRate: number
  ) => Promise<AudioInstance>;
}

/**
 * What each step of a chain made, kept by audio.js's checkpoints (`keysOf`:
 * the sound it starts from, and its edits up to the step, as they are
 * written): a chain renders from the longest start it shares with one made
 * before, so an edit renders from the first step it changes. Kept in
 * memory, within a bound: what each step made at the last runs, the least
 * lately used let go first, and what the slowest step of a chain made, so
 * an edit after it renders from there. Each step renders a block at a time,
 * the page taking a turn every few milliseconds, so it never waits on a long
 * one; one that reads the whole sound first is made by `workers`, where they
 * are given and make it.
 */
export function createKept(
  { default: audio, idOf, keysOf, onto, prefix }: AudioModule,
  wait: Wait,
  workers?: Pick<StageWorkers, "make">
): Kept {
  const recent = audio.store({ max: RECENT });
  const costly = audio.store({ max: COSTLY });
  /** What the steps of long sounds made, made once something is kept there. */
  let filed: ReturnType<typeof audio.store> | undefined;
  /** Those still being written there. */
  const filing = new Map<string, Found>();
  const names = new WeakMap<AudioInstance, string>();
  const ops = audio as unknown as Ops;
  /** How long each op took to render a second of sound, in milliseconds, the last time it did. */
  const speeds = new Map<string, number>();
  /** What each step that measures the sound it takes last came to, by the step as written. */
  const lasts = new Map<string, Measured>();
  /** The steps being made, by what they are kept by and the marks before them. */
  const flights = new Map<string, Flight>();
  const nameOf = (root: AudioInstance) => names.get(root) ?? null;
  /** What measures a step's output as it renders: its block stats, which audio.js reads with it then. */
  const measuring = (sampleRate: number) =>
    (
      audio as unknown as { statSession: (rate: number) => StatSession }
    ).statSession(sampleRate);
  /** Has every page of `sound` in memory. audio.js takes a page that is not there for silence where it waits for none: in an op that reads the whole sound (a pitch shift), or as it plans the edits it renders together, one measuring what the others make (a normalize after an equalizer). */
  const load = (sound: AudioInstance) =>
    (
      audio as unknown as {
        ensurePages: (sound: AudioInstance) => Promise<void>;
      }
    ).ensurePages(sound);
  /** A sound over `channels`, measured as they rendered, as audio.js's own stores open one: its pages views of the channels, and none of it measured again. */
  const soundOver = (
    channels: Float32Array[],
    sampleRate: number,
    stats: AudioStats | undefined
  ) => {
    const length = channels[0]?.length ?? 0;
    const size = audio.PAGE_SIZE;
    return audio.from(
      {
        has: (index: number) => Promise.resolve(index * size < length),
        read: (index: number) =>
          Promise.resolve(
            channels.map((channel) =>
              channel.subarray(index * size, (index + 1) * size)
            )
          ),
        write: () => Promise.resolve(),
      },
      { channels: channels.length, length, sampleRate, stats }
    );
  };
  const found = async (key: string | undefined) =>
    key === undefined
      ? null
      : (((await recent.open(key)) ??
          (await costly.open(key)) ??
          filing.get(key) ??
          (await filed?.open(key))) as Found | null);

  /** The longest start kept, from the `index`-th stage back: what a stage ended on, marked as the chain marks it. */
  const startOf = async (
    keys: readonly string[],
    ends: readonly number[],
    marks: readonly ChainMark[],
    index: number
  ): Promise<{ end: number; kept: Found } | null> => {
    const end = ends[index];
    if (end === undefined) {
      return null;
    }
    const kept = await found(keys[end]);
    return kept?.meta.marks === markedBefore(marks, end)
      ? { end, kept }
      : startOf(keys, ends, marks, index - 1);
  };

  /** The `index`-th edit of a chain as it is written, from its keys: none where it cannot be said. */
  const writtenAt = (keys: readonly string[], index: number) =>
    keys[index + 1]?.slice(keys[index]?.length);

  /** What each of the stages `ends` takes, a share of them all: each op as long as it last took, else a guess. */
  const sharesOf = (
    edits: readonly EditOp[],
    from: number,
    ends: readonly number[]
  ) => {
    const work = ends.map((end, index) =>
      edits
        .slice(ends[index - 1] ?? from, end)
        .reduce((sum, [type]) => sum + (speeds.get(type) ?? GUESS), 0)
    );
    const all = work.reduce((sum, each) => sum + each, 0) || 1;
    return work.map((each) => each / all);
  };

  /** Keeps how long the ops of a stage took, and what its one edit came to where it measures the sound it takes, of the same length: a normalize, which a live sound plays so. */
  const note = async (
    making: Making,
    from: number,
    end: number,
    busy: number,
    made: AudioInstance
  ) => {
    const edits = making.sound.edits.slice(from, end);
    const seconds = made.length / made.sampleRate;
    if (seconds > 0) {
      for (const [type] of edits) {
        speeds.set(type, busy / seconds);
      }
    }
    const input = making.kept?.sound;
    const written = writtenAt(making.keys, from);
    const [type] = edits[0] ?? [];
    if (
      edits.length !== 1 ||
      !(type && input && written && ops.op(type)?.resolve) ||
      input.length !== made.length
    ) {
      return;
    }
    const [before, after, peak] = (await Promise.all([
      input.stat("loudness"),
      made.stat("loudness"),
      made.stat("db"),
    ])) as number[];
    const gain = (after ?? Number.NaN) - (before ?? Number.NaN);
    if (Number.isFinite(gain) && peak !== undefined) {
      lasts.set(written, { gain, peak });
    }
  };

  /** Keeps a step's output by `key`: a long one in the browser's files, written as the next step renders, its samples there and not twice; a short one in memory, among the costly too where it took the longest of its chain yet. */
  const keep = async (
    key: string | undefined,
    kept: Found,
    costliest: boolean
  ) => {
    if (key === undefined) {
      return;
    }
    names.set(kept.sound, key);
    const { channels = [], ...written } = kept.meta;
    if (channels.length * (channels[0]?.length ?? 0) * 4 > LONG) {
      filed ??= filesOf(audio);
      filing.set(key, kept);
      filed
        .set(key, kept.sound, written)
        .catch(() => undefined)
        .finally(() => filing.delete(key));
      return;
    }
    await recent.set(key, kept.sound, kept.meta);
    if (costliest) {
      await costly.set(key, kept.sound, kept.meta);
    }
  };

  /**
   * What a step comes to, `id` naming it: waited for where another chain is
   * making it, so a script changed after a long step goes on from it and
   * never makes it again, else made; `null` once no chain wants it.
   */
  const flown = async (
    id: string,
    going: () => boolean,
    tell: (part: number) => void,
    render: (
      going: () => boolean,
      tell: (part: number) => void
    ) => Promise<Found | null>
  ): Promise<Found | null> => {
    const under = flights.get(id);
    if (under) {
      under.tells.add(tell);
      under.wants.add(going);
      const kept = await under.made;
      // Given up as this chain came to it, it is made for this one.
      return kept || !going() ? kept : flown(id, going, tell, render);
    }
    const tells = new Set([tell]);
    const wants = new Set([going]);
    const made = render(
      () => [...wants].some((wanted) => wanted()),
      (part) => {
        for (const each of tells) {
          each(part);
        }
      }
    ).finally(() => flights.delete(id));
    flights.set(id, { made, tells, wants });
    return await made;
  };

  /** Loads the family of each op `edits` name: what an op reads is known once its own has. */
  const loadOps = (edits: readonly EditOp[]) =>
    Promise.all(
      [...new Set(edits.map(([type]) => type))]
        .filter((type) => !ops.op(type) && ops.plugins?.[type])
        .map((type) => ops.use(type))
    );

  /** A stage rendered on `base`, on the thread this runs on; null once `going()` says to stop. */
  const rendered = async (
    base: AudioInstance,
    { edits, marks }: Stage,
    { going, told }: Pick<Waited, "going" | "told">
  ): Promise<Rendered | null> => {
    // Of what the stage takes: how long what it makes is, audio.js says once its op has loaded.
    const calls = callsOf(base);
    for (const [index, [type, options]] of edits.entries()) {
      mark(base, marks, index);
      base.run([type, options ? { ...options } : {}]);
    }
    const [[type] = [""], ...others] = edits;
    if (others.length > 0 || readsWhole(ops.op(type))) {
      await load(base);
    }
    const samples = await samplesOf(
      base,
      wait,
      { calls, going, told },
      measuring(base.sampleRate)
    );
    return (
      samples && {
        busy: samples.busy,
        channels: samples.channels,
        ...marksOn(base),
        sampleRate: base.sampleRate,
        stats: samples.stats,
      }
    );
  };

  /** A stage as a Worker takes it, each of its sounds read, the page taking its turns; null once `going()` says to stop. */
  const sentOf = async (
    base: AudioInstance,
    { edits, marks }: Stage,
    going: () => boolean
  ): Promise<SentStage | null> => {
    const taken = edits.flatMap(([, options], edit) =>
      Object.entries(options ?? {}).flatMap(([option, value]) =>
        isSound(value) ? [{ edit, option, sound: value }] : []
      )
    );
    const [own, ...others] = await Promise.all(
      [base, ...taken.map(({ sound }) => sound)].map((sound) =>
        samplesOf(sound, wait, { calls: 1, going, told: () => undefined })
      )
    );
    const sounds = taken.flatMap(({ edit, option, sound }, index) => {
      const samples = others[index];
      return samples
        ? [
            {
              channels: samples.channels,
              edit,
              option,
              sampleRate: sound.sampleRate,
            },
          ]
        : [];
    });
    return own && sounds.length === taken.length
      ? {
          channels: own.channels,
          edits: edits.map(([type, options]) => [
            type,
            Object.fromEntries(
              Object.entries(options ?? {}).filter(
                ([, value]) => !isSound(value)
              )
            ),
          ]),
          ...marksOn(base),
          marks,
          sampleRate: base.sampleRate,
          sounds,
        }
      : null;
  };

  /** A stage made on `base`: by a Worker where it reads the whole sound and one makes it, so the page goes on meanwhile, else here. */
  const stageMade = async (
    base: AudioInstance,
    stage: Stage,
    waited: Pick<Waited, "going" | "told">
  ) => {
    // A family that is not there: the stage says so as it renders.
    await loadOps(stage.edits).catch(() => undefined);
    const apart = stage.edits.some(([type]) => readsWhole(ops.op(type)))
      ? await workers?.make(() => sentOf(base, stage, waited.going), waited)
      : undefined;
    return apart === undefined ? await rendered(base, stage, waited) : apart;
  };

  /** Renders the stages of `making` from its `index`-th, each kept: false once it is told to stop. */
  const stages = async (making: Making, index: number): Promise<boolean> => {
    const end = making.ends[index];
    if (end === undefined) {
      return true;
    }
    const { current, marks, next: from, shares, sound } = making;
    const stage: Stage = {
      edits: sound.edits.slice(from, end),
      marks: marks
        .filter(({ at }) => at >= from && at < end)
        .map(({ args, at }) => ({ args, at: at - from })),
    };
    const before = shares.slice(0, index).reduce((sum, each) => sum + each, 0);
    let most = 0;
    const tell = (part: number) => {
      most = Math.max(most, part);
      making.progress(before + (shares[index] ?? 0) * most);
    };
    const key = making.keys[end];
    const marked = markedBefore(marks, end);
    const render = async (
      going: () => boolean,
      told: (part: number) => void
    ): Promise<Found | null> => {
      const made = await stageMade(current, stage, { going, told });
      if (!made) {
        return null;
      }
      const output: StepOutput = {
        markers: made.markers,
        marks: marked,
        most: Math.max(making.most, made.busy),
        regions: made.regions,
      };
      const { slow, work = 0 } = making.kept?.meta ?? {};
      const took = work + made.busy;
      const step: Found = {
        meta: {
          ...output,
          channels: made.channels,
          ...(key !== undefined && took > SLOW
            ? { slow: { ...output, key }, work: 0 }
            : { slow, work: took }),
        },
        sound: soundOver(made.channels, made.sampleRate, made.stats),
      };
      await note(making, from, end, made.busy, step.sound);
      await keep(key, step, made.busy > making.most);
      return step;
    };
    const kept = await (key === undefined
      ? render(making.going, tell)
      : flown(`${key} ${marked}`, making.going, tell, render));
    // Made for another chain, it may no longer be wanted by this one.
    if (!(kept && making.going())) {
      return false;
    }
    current.dispose();
    making.current = onto(kept, []);
    making.kept = kept;
    making.next = end;
    ({ most: making.most } = kept.meta);
    return stages(making, index + 1);
  };

  /** What a live sound plays after its start: each step as it is written, one that measures what it takes by what it last came to, but the first, whose measures its start has; null where one reads the whole sound, or where they take too long to render to play. */
  const played = (
    edits: readonly EditOp[],
    keys: readonly string[],
    from: number
  ): EditOp[] | null => {
    const made: EditOp[] = [];
    let work = 0;
    for (const [left, [type, options]] of edits.entries()) {
      const op = ops.op(type);
      work += speeds.get(type) ?? 0;
      if (!op || readsWhole(op) || work > LIVE_WORK) {
        return null;
      }
      if (left === 0 || !op.resolve) {
        made.push([type, options ? { ...options } : {}]);
        continue;
      }
      const last = lasts.get(writtenAt(keys, from + left) ?? "");
      if (!last) {
        return null;
      }
      made.push(
        ["gain", { value: last.gain }],
        ["ceiling", { limit: last.peak }]
      );
    }
    return made;
  };

  const live: Kept["live"] = async (sound, marks) => {
    const keys = keysOf(sound, nameOf);
    const ends = stagesOf(sound.edits);
    const start = await startOf(keys, ends, marks, ends.length - 1);
    const from = start?.end ?? 0;
    const edits = sound.edits.slice(from);
    await loadOps(edits);
    const steps = played(edits, keys, from);
    if (!steps) {
      return null;
    }
    const current = start ? onto(start.kept, []) : prefix(sound, 0);
    for (const step of steps) {
      current.run(step);
    }
    return current;
  };

  const make: Kept["make"] = async (
    sound,
    marks,
    going,
    progress = () => undefined
  ) => {
    const keys = keysOf(sound, nameOf);
    const ends = stagesOf(sound.edits);
    const start = await startOf(keys, ends, marks, ends.length - 1);
    const from = start?.end ?? 0;
    const left = ends.filter((end) => end > from);
    const making: Making = {
      current: start ? onto(start.kept, []) : prefix(sound, 0),
      ends: left,
      going,
      keys,
      kept: start?.kept ?? null,
      marks,
      most: start?.kept.meta.most ?? 0,
      next: from,
      progress,
      shares: sharesOf(sound.edits, from, left),
      sound,
    };
    try {
      const channels =
        (await stages(making, 0)) &&
        // A sound with no edits renders as it is.
        (making.kept?.meta.channels ??
          (
            await samplesOf(making.current, wait, {
              calls: 1,
              going,
              told: progress,
            })
          )?.channels);
      if (!channels) {
        making.current.dispose();
        return null;
      }
      mark(making.current, marks, sound.edits.length);
      const { slow } = making.kept?.meta ?? {};
      const at = await found(slow?.key);
      return {
        channels,
        ...marksOn(making.current),
        sampleRate: making.current.sampleRate,
        slow: slow && {
          ...slow,
          // Kept since for a chain that marks otherwise, it is not this one's.
          sound: at?.meta.marks === slow.marks ? at.sound : null,
        },
        sound: making.current,
      };
    } catch (error) {
      making.current.dispose();
      throw error;
    }
  };

  /** `channels` measured a part at a time, the page taking its turns. */
  const statsOf = async (channels: Float32Array[], sampleRate: number) => {
    const measured = measuring(sampleRate);
    const pace = pacing(() => true);
    const length = channels[0]?.length ?? 0;
    const measureFrom = async (at: number): Promise<void> => {
      if (at < length) {
        measured.page(
          channels.map((channel) => channel.subarray(at, at + PART))
        );
        await pace.go();
        await measureFrom(at + PART);
      }
    };
    if (length === 0) {
      measured.page(channels);
    }
    await measureFrom(0);
    return measured.done();
  };

  const name: Kept["name"] = (sound, called) => {
    // Another audio.js may make the same steps otherwise: what is kept past the page is this one's.
    names.set(sound, `${audio.version} ${called}`);
  };

  const open: Kept["open"] = async (channels, sampleRate) => {
    const stats = await statsOf(channels, sampleRate);
    const sound = soundOver(channels, sampleRate, stats);
    // A call may take it with edits of its own, rendered together.
    await load(sound);
    name(sound, (await digestOf(stats, sampleRate)) ?? idOf(sound));
    return sound;
  };

  const makeSent: Kept["makeSent"] = async (
    { channels, edits, markers, marks, regions, sampleRate, sounds },
    told
  ) => {
    const opened = await Promise.all(
      sounds.map(
        async (each) =>
          [each, await open(each.channels, each.sampleRate)] as const
      )
    );
    const base = onto(
      {
        meta: { markers, regions },
        sound: await open(channels, sampleRate),
      },
      []
    );
    const whole = edits.map(
      ([type, options], index): EditOp => [
        type,
        {
          ...options,
          ...Object.fromEntries(
            opened
              .filter(([{ edit }]) => edit === index)
              .map(([{ option }, sound]) => [option, sound])
          ),
        },
      ]
    );
    return rendered(base, { edits: whole, marks }, { going: () => true, told });
  };

  const adopt: Kept["adopt"] = async ({
    channels: given,
    sampleRate,
    ...slow
  }) => {
    const channels = [...given];
    const { key, ...output } = slow;
    await keep(
      key,
      {
        meta: { ...output, channels, slow, work: 0 },
        sound: soundOver(
          channels,
          sampleRate,
          await statsOf(channels, sampleRate)
        ),
      },
      true
    );
  };

  return { adopt, live, make, makeSent, name, open };
}
