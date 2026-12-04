import { TAP } from "@/lab/experiments/transport/transport.record";
import type { RecordInput, RecordStream } from "@/models/recording";

/** How often the sound made in code comes, in milliseconds: a block each time. */
const EVERY = 20;
/** The rate of the sound made in code. */
const TONE_RATE = 22_050;
/** The pitch of its notes, in hertz, and how fast each dies away, a second. */
const PITCH = 330;
const DECAY = 9;

/**
 * A sound made in code, as it would come from a microphone: a note on each
 * beat at `bpm`, dying away, in blocks as time goes. What a test and the bench
 * record with no microphone.
 */
export function createToneInput(bpm: () => number): RecordInput {
  return {
    start: () => {
      let heard: ((channels: readonly Float32Array[]) => void) | undefined;
      let made = 0;
      const began = performance.now();
      const timer = setInterval(() => {
        const due = Math.floor(
          ((performance.now() - began) / 1000) * TONE_RATE
        );
        const count = due - made;
        if (count <= 0) {
          return;
        }
        const beat = (60 / bpm()) * TONE_RATE;
        const block = new Float32Array(count);
        for (let index = 0; index < count; index += 1) {
          const sample = made + index;
          const since = (sample % beat) / TONE_RATE;
          block[index] =
            0.8 *
            Math.exp(-DECAY * since) *
            Math.sin((2 * Math.PI * PITCH * sample) / TONE_RATE);
        }
        made = due;
        heard?.([block]);
      }, EVERY);
      const stream: RecordStream = {
        listen: (block) => {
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
 * frame at a time. The browser asks the person first; a refusal is the
 * recording's error.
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
      return {
        listen: (block) => {
          heard = block;
        },
        rate: context.sampleRate,
        // What came since the last frame is left: the take is written as it stood.
        stop: () => {
          cancelAnimationFrame(frame);
          node.port.onmessage = null;
          for (const track of media.getTracks()) {
            track.stop();
          }
          context.close().catch(() => undefined);
        },
      };
    },
  };
}
