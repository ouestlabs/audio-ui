import { TAP } from "@/lab/experiments/audio-editor/audio-editor.record";
import type { RecordInput, RecordStream } from "@/models/recording";
import type { Transport } from "@/models/transport";

/** How often the sound made in code comes, in milliseconds: a block each time. */
const EVERY = 20;
/** The rate of the sound made in code. */
const TONE_RATE = 22_050;
/** The pitch of its notes, in hertz, and how fast each dies away, a second. */
const PITCH = 330;
const DECAY = 9;
/** How late the sound made in code comes, in seconds, as a microphone through an interface would: it tells it. */
const TONE_LATENCY = 0.04;

/** The offsets of a recording the bench offers, in milliseconds: 0 first, its default. */
export const RECORD_OFFSETS = [
  0, -50, -40, -30, -20, -15, -10, -5, 5, 10, 15, 20, 30, 40, 50,
] as const;

/**
 * A sound made in code, as it would come from a microphone: a note on each
 * beat of the transport as it plays, dying away, in blocks as time goes,
 * each sample coming as late as a microphone's latency, which it tells. What
 * a test and the bench record with no microphone: its notes land on the
 * beats once the take is placed by its latency.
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

/**
 * The page's microphone, as it comes: its blocks gathered and handed on a
 * frame at a time, from the moment it is listened to, and its latency as the
 * browser tells it (none where it does not). The browser asks the person
 * first; a refusal is the recording's error.
 */
export function createMicInput(): RecordInput {
  return {
    start: async () => {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: {
          autoGainControl: false,
          echoCancellation: false,
          noiseSuppression: false,
        },
      });
      const context = new AudioContext();
      const url = URL.createObjectURL(
        new Blob([TAP], { type: "text/javascript" })
      );
      await context.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      const node = new AudioWorkletNode(context, "take-tap");
      // Pulled by the output, which hears nothing of it.
      const silent = context.createGain();
      silent.gain.value = 0;
      context.createMediaStreamSource(media).connect(node);
      node.connect(silent).connect(context.destination);
      let heard: ((channels: readonly Float32Array[]) => void) | undefined;
      let waiting: Float32Array[][] = [];
      let frame = 0;
      const flush = () => {
        frame = 0;
        const blocks = waiting;
        waiting = [];
        const channels = blocks[0]?.length ?? 0;
        const length = blocks.reduce(
          (all, block) => all + (block[0]?.length ?? 0),
          0
        );
        if (!(channels && length)) {
          return;
        }
        const joined = Array.from({ length: channels }, (_, channel) => {
          const samples = new Float32Array(length);
          let at = 0;
          for (const block of blocks) {
            const part = block[channel] ?? new Float32Array(0);
            samples.set(part, at);
            at += part.length;
          }
          return samples;
        });
        heard?.(joined);
      };
      node.port.onmessage = ({ data }: MessageEvent<Float32Array[]>) => {
        waiting.push(data);
        frame ||= requestAnimationFrame(flush);
      };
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
        rate: context.sampleRate,
        // What came since the last frame is left: the take is written as it stood.
        stop: () => {
          cancelAnimationFrame(frame);
          node.port.onmessage = null;
          for (const each of media.getTracks()) {
            each.stop();
          }
          context.close().catch(() => undefined);
        },
      };
    },
  };
}
