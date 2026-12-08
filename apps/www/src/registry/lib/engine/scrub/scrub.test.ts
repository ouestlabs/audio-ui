import { afterAll, describe, expect, test } from "bun:test";
import { BUNDLES, inputsHash } from "../../../../../scripts/engine/worklet.ts";
import { SCRUB_PROCESSOR, type ScrubMessage } from "./protocol";
import { SCRUB_WORKLET, SCRUB_WORKLET_INPUTS } from "./worklet-source";

interface FakeProcessor {
  port: { onmessage: ((event: { data: ScrubMessage }) => void) | null };
  process: (inputs: Float32Array[][], outputs: Float32Array[][]) => boolean;
}

const RATE = 48_000;
const GLOBALS = ["sampleRate", "registerProcessor", "AudioWorkletProcessor"];

/** Runs the shipped source as an AudioWorkletGlobalScope would, and returns the processors it registers. */
function loadShipped() {
  const registered = new Map<string, new () => FakeProcessor>();
  const scope = globalThis as Record<string, unknown>;
  scope.sampleRate = RATE;
  scope.registerProcessor = (
    name: string,
    processor: new () => FakeProcessor
  ) => registered.set(name, processor);
  scope.AudioWorkletProcessor = class {
    port = { onmessage: null, postMessage: () => undefined };
  };
  new Function(SCRUB_WORKLET)();
  return registered;
}

afterAll(() => {
  const scope = globalThis as Record<string, unknown>;
  for (const name of GLOBALS) {
    delete scope[name];
  }
});

/** The peak of what the processor plays over `blocks` blocks. */
function played(processor: FakeProcessor, blocks: number) {
  let peak = 0;
  for (let block = 0; block < blocks; block += 1) {
    const out = [new Float32Array(128), new Float32Array(128)];
    processor.process([], [out]);
    for (const channel of out) {
      for (const sample of channel) {
        peak = Math.max(peak, Math.abs(sample));
      }
    }
  }
  return peak;
}

describe("the scrub's worklet", () => {
  test("is bundled from its sources as they are: run `bun run engine:worklet` after changing them", async () => {
    const scrub = BUNDLES.find(({ constant }) => constant === "SCRUB_WORKLET");
    expect(scrub && (await inputsHash(scrub.entry))).toBe(SCRUB_WORKLET_INPUTS);
  });

  test("plays the moment held of the sound it was sent, and falls silent once let go", () => {
    const Processor = loadShipped().get(SCRUB_PROCESSOR);
    expect(Processor).toBeDefined();
    if (!Processor) {
      return;
    }
    const processor = new Processor();
    const tone = Float32Array.from(
      { length: RATE },
      (_, index) => 0.5 * Math.sin((2 * Math.PI * 440 * index) / RATE)
    );
    const tell = (data: ScrubMessage) => processor.port.onmessage?.({ data });
    expect(played(processor, 4)).toBe(0);
    tell({ channels: [tone], sampleRate: RATE, type: "sound" });
    tell({ band: null, method: "tape", time: 0.5, type: "play" });
    tell({ band: null, method: "loop", time: 0.5, type: "play" });
    expect(played(processor, 40)).toBeGreaterThan(0.05);
    tell({ type: "stop" });
    played(processor, 40);
    expect(played(processor, 4)).toBe(0);
  });
});
