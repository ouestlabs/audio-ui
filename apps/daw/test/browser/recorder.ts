/** What the workstation sends to the speakers, recorded sample by sample, for the checks that listen. */
import type { Page } from "playwright-core";

/** Taps every output of the page's live contexts into `window.heard`: called before the page opens. */
export async function recordOutput(page: Page) {
  await page.addInitScript(() => {
    const heard = { blocks: [] as Float32Array[], from: -1, rate: 0 };
    (window as unknown as { heard: typeof heard }).heard = heard;
    const source = `registerProcessor("tap", class extends AudioWorkletProcessor {
      process([input]) {
        if (input[0]) this.port.postMessage([currentFrame, input[0].slice()]);
        return true;
      }
    });`;
    const taps = new WeakMap<BaseAudioContext, AudioNode[]>();
    const { connect } = AudioNode.prototype;
    const tapped = function (this: AudioNode, ...args: unknown[]) {
      const [to] = args;
      const { context } = this;
      if (
        to instanceof AudioDestinationNode &&
        context instanceof AudioContext
      ) {
        const waiting = taps.get(context);
        if (waiting) {
          waiting.push(this);
        } else {
          const sources: AudioNode[] = [this];
          taps.set(context, sources);
          const url = URL.createObjectURL(
            new Blob([source], { type: "text/javascript" })
          );
          context.audioWorklet.addModule(url).then(() => {
            const tap = new AudioWorkletNode(context, "tap", {
              channelCount: 1,
              channelCountMode: "explicit",
              numberOfOutputs: 0,
            });
            tap.port.onmessage = ({ data: [frame, block] }) => {
              if (heard.from < 0) {
                heard.from = frame;
                heard.rate = context.sampleRate;
              }
              heard.blocks.push(block);
            };
            const into = connect as (
              this: AudioNode,
              to: AudioNode
            ) => AudioNode;
            for (const each of sources) {
              into.call(each, tap);
            }
            sources.push = (...more) => {
              for (const each of more) {
                into.call(each, tap);
              }
              return 0;
            };
          });
        }
      }
      return (connect as (...all: unknown[]) => unknown).apply(this, args);
    };
    AudioNode.prototype.connect = tapped as typeof connect;
  });
}

/** Forgets what was recorded so far. */
export const forgetOutput = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { heard: { blocks: unknown[] } }).heard.blocks = [];
  });

/** What was recorded since, at 48 kHz or the context's rate. */
export async function outputHeard(page: Page) {
  const { base, rate } = await page.evaluate(() => {
    const { blocks, rate: at } = (
      window as unknown as { heard: { blocks: Float32Array[]; rate: number } }
    ).heard;
    const all = new Float32Array(blocks.length * 128);
    for (const [index, block] of blocks.entries()) {
      all.set(block, index * 128);
    }
    const bytes = new Uint8Array(all.buffer);
    let text = "";
    for (let from = 0; from < bytes.length; from += 32_768) {
      text += String.fromCharCode(...bytes.subarray(from, from + 32_768));
    }
    return { base: btoa(text), rate: at };
  });
  return {
    rate,
    samples: new Float32Array(
      Uint8Array.from(Buffer.from(base, "base64")).buffer
    ),
  };
}
