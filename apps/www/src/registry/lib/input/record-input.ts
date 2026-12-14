import type { Parameter } from "@/models/parameter";
import type { RecordInput, RecordStream } from "@/models/recording";
import type { Tracks } from "@/models/tracks";
import type { Transport } from "@/models/transport";
import { createInputRecorder } from "@/registry/lib/input/input-recorder";

/** How often the sound made in code comes, in milliseconds: a block each time. */
const EVERY = 20;
/** The rate of the sound made in code. */
const TONE_RATE = 22_050;
/** The pitch of its notes, in hertz, and how fast each dies away, a second. */
const PITCH = 330;
const DECAY = 9;
/** How late the sound made in code comes, in seconds, as a microphone through an interface would: it tells it. */
const TONE_LATENCY = 0.04;

/**
 * A sound made in code, as it would come from a microphone: a note on each
 * beat of the transport as it plays, dying away, in blocks as time goes,
 * each sample coming as late as a microphone's latency, which it tells. What
 * a recording takes with no microphone: its notes land on the beats once the
 * take is placed by its latency.
 */
export function createToneInput(
  transport: Pick<Transport, "beat"> & { state: () => { bpm: number } }
): RecordInput {
  return {
    start: () => {
      let heard: ((channels: readonly Float32Array[]) => void) | undefined;
      let made = 0;
      const began = performance.now();
      const timer = setInterval(() => {
        const now = performance.now();
        const due = Math.floor(((now - began) / 1000) * TONE_RATE);
        const count = due - made;
        if (count <= 0) {
          return;
        }
        const { bpm } = transport.state();
        const position = transport.beat();
        const block = new Float32Array(count);
        for (let index = 0; index < count; index += 1) {
          const sample = made + index;
          // The beat the sound of this sample was played at: it comes a latency later.
          const ago = (due - sample) / TONE_RATE + TONE_LATENCY;
          const beat = position - (ago * bpm) / 60;
          const since = (beat - Math.floor(beat)) * (60 / bpm);
          block[index] =
            0.8 *
            Math.exp(-DECAY * since) *
            Math.sin((2 * Math.PI * PITCH * sample) / TONE_RATE);
        }
        made = due;
        heard?.([block]);
      }, EVERY);
      const stream: RecordStream = {
        latency: TONE_LATENCY,
        // What was made before is no take's: the first sample heard is now's.
        listen: (block) => {
          made = Math.floor(((performance.now() - began) / 1000) * TONE_RATE);
          heard = block;
        },
        rate: TONE_RATE,
        stop: () => clearInterval(timer),
      };
      return Promise.resolve(stream);
    },
  };
}

/** The samples of `blocks` one after the other, a channel each. */
function joined(blocks: readonly (readonly Float32Array[])[]) {
  const channels = blocks[0]?.length ?? 0;
  const length = blocks.reduce(
    (all, block) => all + (block[0]?.length ?? 0),
    0
  );
  return Array.from({ length: channels }, (_, channel) => {
    const samples = new Float32Array(length);
    let at = 0;
    for (const block of blocks) {
      const part = block[channel] ?? new Float32Array(0);
      samples.set(part, at);
      at += part.length;
    }
    return samples;
  });
}

/** An input open on an audio context: its sound as a node, until it is let go of. */
export interface OpenInput {
  /** How late its samples come after the sound reached it, in seconds, when the browser tells it. */
  latency?: number;
  readonly node: AudioNode;
  /** Lets go of it: it closes once no one else holds it. */
  release: () => void;
}

/** The page's microphone: what a recording takes, and what is heard live. */
export interface MicInput extends RecordInput {
  /** Opens it, or shares it when a take or a monitor has it open already: the browser asks once. Refused with why it cannot be. */
  open: () => Promise<OpenInput>;
}

/** A microphone open, and how many hold it. */
interface SharedInput {
  readonly device: string | undefined;
  holders: number;
  readonly opening: Promise<{
    close: () => void;
    latency?: number;
    node: AudioNode;
  }>;
}

/**
 * The page's microphone on the context `context` gives, which it never
 * closes: its blocks gathered and handed on a frame at a time, from the
 * moment it is listened to, and its latency as the browser tells it (none
 * where it does not). The input is the one `device` names as it starts, by
 * its device id, the browser's default when it names none or that one is
 * gone. A take and a monitor open at once share one stream, which closes
 * with the last of them. The browser asks the person first; a refusal is the
 * recording's error.
 */
export function createMicInput(
  context: () => AudioContext | null,
  device: () => string | undefined = () => undefined
): MicInput {
  let shared: SharedInput | undefined;
  const forget = (input: SharedInput) => {
    if (shared === input) {
      shared = undefined;
    }
  };

  const ask = async (
    opened: AudioContext,
    id: string | undefined,
    unplugged: () => void
  ) => {
    const media = await navigator.mediaDevices.getUserMedia({
      audio: {
        autoGainControl: false,
        // A device asked for, not required: one unplugged since leaves the default.
        ...(id ? { deviceId: id } : {}),
        echoCancellation: false,
        noiseSuppression: false,
      },
    });
    await opened.resume();
    const node = opened.createMediaStreamSource(media);
    const [track] = media.getAudioTracks();
    const { latency } = (track?.getSettings() ?? {}) as { latency?: number };
    track?.addEventListener("ended", unplugged);
    return {
      close: () => {
        node.disconnect();
        for (const each of media.getTracks()) {
          each.stop();
        }
      },
      latency: typeof latency === "number" ? latency : undefined,
      node,
    };
  };

  const open: MicInput["open"] = async () => {
    const opened = context();
    if (!opened) {
      throw new Error("This page has no audio context to record on.");
    }
    const id = device();
    const held: SharedInput =
      shared && shared.device === id
        ? shared
        : {
            device: id,
            holders: 0,
            // Unplugged, it is no one's to share: the next to ask opens another.
            opening: ask(opened, id, () => forget(held)),
          };
    shared = held;
    held.holders += 1;
    const leave = () => {
      held.holders -= 1;
      if (held.holders > 0) {
        return false;
      }
      forget(held);
      return true;
    };
    try {
      const { close, latency, node } = await held.opening;
      let mine = true;
      return {
        latency,
        node,
        release: () => {
          if (mine && leave()) {
            close();
          }
          mine = false;
        },
      };
    } catch (error) {
      leave();
      throw error;
    }
  };

  return {
    open,
    start: async () => {
      const input = await open();
      let heard: ((channels: readonly Float32Array[]) => void) | undefined;
      let waiting: (readonly Float32Array[])[] = [];
      let frame = 0;
      const flush = () => {
        frame = 0;
        const blocks = waiting;
        waiting = [];
        const channels = joined(blocks);
        if (channels[0]?.length) {
          heard?.(channels);
        }
      };
      const recorder = await createInputRecorder(
        input.node.context,
        ({ channels }) => {
          waiting.push(channels);
          frame ||= requestAnimationFrame(flush);
        }
      );
      if (!recorder) {
        input.release();
        throw new Error("This page cannot record: it has no audio worklets.");
      }
      input.node.connect(recorder.input);
      recorder.start();
      return {
        latency: input.latency,
        // What came before is no take's: the first block heard is the first after now.
        listen: (block) => {
          waiting = [];
          heard = block;
        },
        rate: input.node.context.sampleRate,
        // What came since the last frame is left: the take is written as it stood.
        stop: () => {
          cancelAnimationFrame(frame);
          input.node.disconnect(recorder.input);
          recorder.dispose();
          input.release();
        },
      };
    },
  };
}

/**
 * Plays `input` on the armed audio tracks while `on` is, recording or not,
 * through their devices and strips: open only while one is armed, closed as
 * the last is disarmed. Off, an armed track records without being heard,
 * which a microphone near speakers needs. `refused` hears why the input
 * could not open; it is asked for again once disarmed and armed, or switched
 * off and on. `reopen` takes the input anew, when another is picked; `stop`
 * ends it.
 */
export function bindInputMonitor({
  input,
  monitorInput,
  on,
  refused,
  tracks,
}: {
  input: Pick<MicInput, "open">;
  /** Plays the node on the tracks, none with `null`: the arrangement player's. */
  monitorInput: (node: AudioNode | null, into: readonly string[]) => void;
  /** Whether the input is heard: a toggle. */
  on: Pick<Parameter, "get" | "subscribe">;
  refused?: (error: unknown) => void;
  tracks: Pick<Tracks, "get" | "subscribe">;
}) {
  let opened: OpenInput | undefined;
  /** The tracks it plays on, or is opening for: none when it is closed. */
  let into: readonly string[] = [];
  /** The opening going on: one let go of meanwhile is closed as it comes. */
  let asked = 0;

  const open = async () => {
    asked += 1;
    const which = asked;
    try {
      const got = await input.open();
      if (which !== asked) {
        got.release();
        return;
      }
      opened = got;
      monitorInput(got.node, into);
    } catch (error) {
      if (which === asked) {
        refused?.(error);
      }
    }
  };
  const close = () => {
    asked += 1;
    into = [];
    if (opened) {
      monitorInput(null, []);
      opened.release();
      opened = undefined;
    }
  };
  const follow = () => {
    const armed =
      on.get() === true
        ? tracks
            .get()
            .filter(
              (track) => track.armed && (track.kind ?? "audio") === "audio"
            )
            .map((track) => track.id)
        : [];
    if (armed.join() === into.join()) {
      return;
    }
    if (armed.length === 0) {
      close();
      return;
    }
    const closed = into.length === 0;
    into = armed;
    if (opened) {
      monitorInput(opened.node, into);
    } else if (closed) {
      open();
    }
  };
  follow();
  const stops = [tracks.subscribe(follow), on.subscribe(follow)];
  return {
    reopen: () => {
      close();
      follow();
    },
    stop: () => {
      for (const stop of stops) {
        stop();
      }
      close();
    },
  };
}
