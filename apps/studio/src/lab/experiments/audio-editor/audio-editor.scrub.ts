import type { MethodName } from "@audio/scrub";

/** The ways to hear a moment, in audio.js's order, and what each is called; the first is the closest to the sound around the caret. */
export const SCRUB_METHODS = {
  hybrid: "Vocoder and noise",
  vocoder: "Vocoder",
  random: "Random phase",
  lines: "Lines",
  bank: "Bank",
  grains: "Grains",
  loop: "Loop",
  tape: "Tape",
} satisfies Record<MethodName, string>;

export type ScrubMethod = MethodName;

/** What the bench has to choose from. */
export const SCRUB_CHOICES = [
  ...(Object.keys(SCRUB_METHODS) as ScrubMethod[]),
  "off",
] as const;

/** What the worklet is told. */
export type ScrubMessage =
  | { channels: Float32Array[]; sampleRate: number; type: "sound" }
  | {
      band: [number, number] | null;
      method: ScrubMethod;
      time: number;
      type: "play";
    }
  | { type: "stop" };

/** A sound a moment of is heard. */
interface Heard {
  channels: readonly ArrayLike<number>[];
  sampleRate: number;
}

/**
 * Plays the moment under a caret for as long as it is held. The device is
 * opened by the first press, which a browser asks for, and the sound is sent
 * to it when it is another one.
 */
export function createScrub() {
  let context: AudioContext | null = null;
  let loading: Promise<unknown> | null = null;
  let node: AudioWorkletNode | null = null;
  let sent: readonly ArrayLike<number>[] | null = null;
  /** The last moment asked, which a press let go before the worklet came takes back. */
  let asked: object | null = null;

  const tell = (message: ScrubMessage, transfer: Transferable[] = []) =>
    node?.port.postMessage(message, transfer);
  const open = async () => {
    const made = context ?? new AudioContext();
    context = made;
    loading ??= import(
      "@/lab/experiments/audio-editor/audio-editor.scrub-worklet?worker&url"
    ).then(({ default: url }) => made.audioWorklet.addModule(url));
    await Promise.all([made.resume(), loading]);
    return made;
  };
  return {
    play: async (
      { channels, sampleRate }: Heard,
      time: number,
      method: ScrubMethod,
      band: readonly [number, number] | null
    ) => {
      const call = {};
      asked = call;
      const opened = await open();
      if (asked !== call) {
        return;
      }
      if (!node) {
        node = new AudioWorkletNode(opened, "scrub", {
          numberOfInputs: 0,
          outputChannelCount: [2],
        });
        node.connect(opened.destination);
      }
      if (sent !== channels) {
        sent = channels;
        const copies = channels.map((samples) => Float32Array.from(samples));
        tell(
          { channels: copies, sampleRate, type: "sound" },
          copies.map(({ buffer }) => buffer)
        );
      }
      tell({ band: band && [band[0], band[1]], method, time, type: "play" });
    },
    remove: () => {
      asked = null;
      node?.disconnect();
      context?.close().catch(() => undefined);
    },
    stop: () => {
      asked = null;
      tell({ type: "stop" });
    },
  };
}
