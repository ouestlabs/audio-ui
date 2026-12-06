import { type MethodName, methods, type Voice } from "@audio/scrub";
import type { ScrubMessage } from "@/lab/experiments/audio-editor/audio-editor.scrub";

/** What a worklet's scope has, which the DOM's types leave out. */
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(
  name: string,
  processor: new () => AudioWorkletProcessor
): void;

const BLOCK = 128;

/** How long the voice takes to come and go, in seconds. */
const FADE = 0.01;

/**
 * Plays the moment under a caret while it is held, and the sound at the
 * caret's speed as it moves: a voice of `@audio/scrub`, run at the sound's
 * own rate and read between its samples at the device's.
 */
class ScrubProcessor extends AudioWorkletProcessor {
  #band: [number, number] | null = null;
  #block: Float32Array[] = [];
  #caret = 0;
  #gain = 0;
  #method: MethodName = "hybrid";
  #next = new Float64Array(0);
  #previous = new Float64Array(0);
  /** Which sample of the block comes next. */
  #read = BLOCK;
  #sound: Float32Array[] = [];
  #soundRate = sampleRate;
  /** What the gain goes to: 1 while the caret is held. */
  #target = 0;
  /** Where the device's reading is between two samples of the voice. */
  #turn = 1;
  #voice: Voice | null = null;

  constructor() {
    super();
    this.port.onmessage = ({ data }: MessageEvent<ScrubMessage>) => {
      this.#hear(data);
    };
  }

  #hear(message: ScrubMessage) {
    if (message.type === "sound") {
      this.#sound = message.channels;
      this.#soundRate = message.sampleRate;
      this.#voice = null;
      this.#gain = 0;
    } else if (message.type === "stop") {
      this.#target = 0;
    } else {
      this.#band = message.band;
      this.#caret = message.time * this.#soundRate;
      this.#target = 1;
      if (message.method !== this.#method) {
        this.#method = message.method;
        this.#voice = null;
      }
    }
  }

  #begin() {
    this.#voice = methods[this.#method].make(
      this.#sound,
      this.#soundRate,
      this.#caret
    );
    this.#block = this.#sound.map(() => new Float32Array(BLOCK));
    this.#previous = new Float64Array(this.#sound.length);
    this.#next = new Float64Array(this.#sound.length);
    this.#gain = 0;
    this.#read = BLOCK;
    this.#turn = 1;
    return this.#voice;
  }

  #step(voice: Voice) {
    if (this.#read === BLOCK) {
      voice.render(this.#block, this.#caret);
      this.#read = 0;
    }
    for (const [channel, samples] of this.#block.entries()) {
      this.#previous[channel] = this.#next[channel] ?? 0;
      this.#next[channel] = samples[this.#read] ?? 0;
    }
    this.#read += 1;
    this.#turn -= 1;
  }

  process(_inputs: Float32Array[][], [out = []]: Float32Array[][]) {
    if (!(this.#voice || (this.#target > 0 && this.#sound.length > 0))) {
      return true;
    }
    const voice = this.#voice ?? this.#begin();
    voice.band = this.#band;
    const fade = (this.#target * 2 - 1) / (FADE * sampleRate);
    for (let index = 0; index < (out[0]?.length ?? 0); index += 1) {
      while (this.#turn >= 1) {
        this.#step(voice);
      }
      this.#gain = Math.min(Math.max(this.#gain + fade, 0), 1);
      for (const [channel, samples] of out.entries()) {
        const from = Math.min(channel, this.#block.length - 1);
        const before = this.#previous[from] ?? 0;
        const after = this.#next[from] ?? 0;
        samples[index] = (before + (after - before) * this.#turn) * this.#gain;
      }
      this.#turn += this.#soundRate / sampleRate;
    }
    if (this.#target === 0 && this.#gain === 0) {
      this.#voice = null;
    }
    return true;
  }
}

registerProcessor("scrub", ScrubProcessor);
