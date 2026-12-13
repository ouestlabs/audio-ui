import type { AudioInstance, AudioStats, EditOp } from "audio";

type AudioModule = typeof import("audio");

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

/** What a chain came to: its samples, a channel each, where its marks stand, in seconds, and a sound of its own over the samples, to play and to dispose. */
export interface Made {
  /** Its samples, the very ones kept: read them, never write into them. */
  readonly channels: Float32Array[];
  readonly markers: readonly Moment[];
  readonly regions: readonly Stretch[];
  readonly sampleRate: number;
  readonly sound: AudioInstance;
}

/** What is kept with a step's output, beside its sound. */
interface StepMeta {
  /** The samples the sound kept plays. */
  readonly channels: Float32Array[];
  /** Where the marks made before it stand on it, in seconds. */
  readonly markers: Moment[];
  /** The marks made before it, as the chain wrote them: an output is a start only for a chain that marks the same. */
  readonly marks: string;
  /** How long the slowest step up to it took to render, in milliseconds. */
  readonly most: number;
  readonly regions: Stretch[];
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
  readonly sound: AudioInstance;
}

/** What each step made at the last runs, kept within 256 MiB, the least lately used let go first. */
const RECENT = 2 ** 28;
/** What the slowest step of a chain made, kept within 128 MiB, so an edit after it renders from there. */
const COSTLY = 2 ** 27;
/** How long a sound renders before the page takes a turn, in milliseconds: a frame drawn, a key typed. */
const SLICE = 8;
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

/** A sound's samples, rendered a block at a time into room for as many as audio.js plans, the page taking its turns, how long that took, and their block stats where `measured` measures them as they pass; null once `going()` says to stop. */
async function samplesOf(
  sound: AudioInstance,
  going: () => boolean,
  measured?: StatSession
) {
  const pace = pacing(going);
  let channels: Float32Array[] = [];
  let length = 0;
  for await (const block of sound) {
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
    if (!(await pace.go())) {
      return null;
    }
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

/** Where `sound`'s marks stand, in seconds, as audio.js placed them. */
const marksOn = (sound: AudioInstance) => ({
  markers: sound.markers.map(({ label = "", time }) => ({ label, time })),
  regions: sound.regions.map(({ at, duration, label = "" }) => ({
    at,
    duration,
    label,
  })),
});

/** What each step made, kept, as `createKept` gives it. */
export interface Kept {
  /**
   * What `sound` comes to, its `marks` made where they stand among its
   * edits: from what was kept of the longest start it shares with a chain
   * made before, each step after it rendered in turn and kept; null once
   * `going()` says to stop.
   */
  readonly make: (
    sound: AudioInstance,
    marks: readonly ChainMark[],
    going: () => boolean
  ) => Promise<Made | null>;
  /** Names a sound chains start from, as what is kept knows it: by the same name, the same samples, a name of its own where none is given. A sound with no name keeps nothing of its steps. */
  readonly name: (sound: AudioInstance, name?: string) => void;
  /** A sound over a file's `channels`, measured a part at a time, the page taking its turns: what the chains that open the file start from. */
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
 * one.
 */
export function createKept({
  default: audio,
  keysOf,
  onto,
  prefix,
}: AudioModule): Kept {
  const recent = audio.store({ max: RECENT });
  const costly = audio.store({ max: COSTLY });
  const names = new WeakMap<AudioInstance, string>();
  let named = 0;
  const nameOf = (root: AudioInstance) => names.get(root) ?? null;
  /** What measures a step's output as it renders: its block stats, which audio.js reads with it then. */
  const measuring = (sampleRate: number) =>
    (
      audio as unknown as { statSession: (rate: number) => StatSession }
    ).statSession(sampleRate);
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
          (await costly.open(key))) as Found | null);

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

  /** Renders the stages of `making` from its `index`-th, each kept: false once it is told to stop. */
  const stages = async (making: Making, index: number): Promise<boolean> => {
    const end = making.ends[index];
    if (end === undefined) {
      return true;
    }
    const { current, marks, sound } = making;
    for (; making.next < end; making.next += 1) {
      mark(current, marks, making.next);
      const [type, options] = sound.edits[making.next] ?? [];
      if (type) {
        current.run([type, options ? { ...options } : {}]);
      }
    }
    const rendered = await samplesOf(
      current,
      making.going,
      measuring(current.sampleRate)
    );
    if (!rendered) {
      return false;
    }
    const meta: StepMeta = {
      channels: rendered.channels,
      marks: markedBefore(marks, end),
      most: Math.max(making.most, rendered.busy),
      ...marksOn(current),
    };
    const kept: Found = {
      meta,
      sound: soundOver(rendered.channels, current.sampleRate, rendered.stats),
    };
    const key = making.keys[end];
    if (key !== undefined) {
      names.set(kept.sound, key);
      await recent.set(key, kept.sound, meta);
      if (rendered.busy > making.most) {
        await costly.set(key, kept.sound, meta);
      }
    }
    current.dispose();
    making.current = onto(kept, []);
    making.kept = kept;
    ({ most: making.most } = meta);
    return stages(making, index + 1);
  };

  const make: Kept["make"] = async (sound, marks, going) => {
    const keys = keysOf(sound, nameOf);
    const ends = stagesOf(sound.edits);
    const start = await startOf(keys, ends, marks, ends.length - 1);
    const from = start?.end ?? 0;
    const making: Making = {
      current: start ? onto(start.kept, []) : prefix(sound, 0),
      ends: ends.filter((end) => end > from),
      going,
      keys,
      kept: start?.kept ?? null,
      marks,
      most: start?.kept.meta.most ?? 0,
      next: from,
      sound,
    };
    try {
      const channels =
        (await stages(making, 0)) &&
        // A sound with no edits renders as it is.
        (making.kept?.meta.channels ??
          (await samplesOf(making.current, going))?.channels);
      if (!channels) {
        making.current.dispose();
        return null;
      }
      mark(making.current, marks, sound.edits.length);
      return {
        channels,
        ...marksOn(making.current),
        sampleRate: making.current.sampleRate,
        sound: making.current,
      };
    } catch (error) {
      making.current.dispose();
      throw error;
    }
  };

  const open: Kept["open"] = async (channels, sampleRate) => {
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
    return soundOver(channels, sampleRate, measured.done());
  };

  return {
    make,
    name: (sound, name) => {
      named += 1;
      names.set(sound, name ?? `sound ${named}`);
    },
    open,
  };
}
