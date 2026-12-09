import { loadWorklet } from "../worklet";
import {
  SCRUB_PROCESSOR,
  type ScrubMessage,
  type ScrubMethod,
} from "./protocol";
import { SCRUB_WORKLET } from "./worklet-source";

export {
  SCRUB_PROCESSOR,
  type ScrubMessage,
  type ScrubMethod,
} from "./protocol";
export { SCRUB_WORKLET, SCRUB_WORKLET_INPUTS } from "./worklet-source";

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
} satisfies Record<ScrubMethod, string>;

/** A sound a moment of is heard. */
interface Heard {
  channels: readonly ArrayLike<number>[];
  sampleRate: number;
}

/**
 * Plays the moment under a caret for as long as it is held, and the sound at
 * the caret's speed as it moves: a voice of `@audio/scrub` in a worklet, on
 * the context `context` gives, which it never closes. The first press loads
 * the processor (a browser asks for a gesture before sound), and the sound is
 * sent to it when it is another one.
 */
export function createScrub({
  context,
}: {
  context: () => AudioContext | null;
}) {
  let node: AudioWorkletNode | null = null;
  let sent: readonly ArrayLike<number>[] | null = null;
  /** The last moment asked, which a press let go before the processor came takes back. */
  let asked: object | null = null;

  const tell = (message: ScrubMessage, transfer: Transferable[] = []) =>
    node?.port.postMessage(message, transfer);
  return {
    /** Plays the moment at `time` of `sound` by `method`, its band alone when one is given, until `stop`. */
    play: async (
      { channels, sampleRate }: Heard,
      time: number,
      method: ScrubMethod,
      band: readonly [number, number] | null
    ) => {
      const call = {};
      asked = call;
      const opened = context();
      if (!opened) {
        return;
      }
      opened.resume().catch(() => undefined);
      const loaded = await loadWorklet(opened, SCRUB_WORKLET);
      if (!loaded || asked !== call) {
        return;
      }
      if (!node) {
        node = new AudioWorkletNode(opened, SCRUB_PROCESSOR, {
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
    /** Lets go of the processor; the context stays the page's. */
    remove: () => {
      asked = null;
      node?.disconnect();
      node = null;
      sent = null;
    },
    /** Lets the moment go, faded out. */
    stop: () => {
      asked = null;
      tell({ type: "stop" });
    },
  };
}

export type Scrub = ReturnType<typeof createScrub>;
