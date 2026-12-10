import type { RecordInput, RecordStream } from "@/models/recording";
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

/**
 * The page's microphone on the context `context` gives, which it never
 * closes: its blocks gathered and handed on a frame at a time, from the
 * moment it is listened to, and its latency as the browser tells it (none
 * where it does not). The input is the one `device` names as it starts, by
 * its device id, the browser's default when it names none or that one is
 * gone. The browser asks the person first; a refusal is the recording's
 * error.
 */
export function createMicInput(
  context: () => AudioContext | null,
  device: () => string | undefined = () => undefined
): RecordInput {
  return {
    start: async () => {
      const opened = context();
      if (!opened) {
        throw new Error("This page has no audio context to record on.");
      }
      const id = device();
      const media = await navigator.mediaDevices.getUserMedia({
        audio: {
          autoGainControl: false,
          // A device asked for, not required: one unplugged since leaves the default.
          ...(id ? { deviceId: id } : {}),
          echoCancellation: false,
          noiseSuppression: false,
        },
      });
      const release = () => {
        for (const each of media.getTracks()) {
          each.stop();
        }
      };
      await opened.resume();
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
      const recorder = await createInputRecorder(opened, ({ channels }) => {
        waiting.push(channels);
        frame ||= requestAnimationFrame(flush);
      });
      if (!recorder) {
        release();
        throw new Error("This page cannot record: it has no audio worklets.");
      }
      const input = opened.createMediaStreamSource(media);
      input.connect(recorder.input);
      recorder.start();
      const [track] = media.getAudioTracks();
      const { latency } = (track?.getSettings() ?? {}) as {
        latency?: number;
      };
      return {
        latency: typeof latency === "number" ? latency : undefined,
        // What came before is no take's: the first block heard is the first after now.
        listen: (block) => {
          waiting = [];
          heard = block;
        },
        rate: opened.sampleRate,
        // What came since the last frame is left: the take is written as it stood.
        stop: () => {
          cancelAnimationFrame(frame);
          input.disconnect();
          recorder.dispose();
          release();
        },
      };
    },
  };
}
