/**
 * The page's audio with no audio, for a measure run in Bun: each node's
 * methods do nothing and each of its params is one that takes every call, so
 * what is measured is the script around the audio. Installed as the global
 * `AudioContext`, with frames that never run (a meter's `measure` is called
 * by the measure itself).
 */

const noop = () => undefined;

/** A param that takes every call and does nothing with it. */
function param() {
  const own: Record<string, unknown> = { value: 0 };
  for (const method of [
    "cancelAndHoldAtTime",
    "cancelScheduledValues",
    "exponentialRampToValueAtTime",
    "linearRampToValueAtTime",
    "setTargetAtTime",
    "setValueAtTime",
  ]) {
    own[method] = () => own;
  }
  return own;
}

class StandInContext {
  currentTime = 0;
  sampleRate = 48_000;
  destination = this.node();
  close = async () => undefined;
  resume = async () => undefined;
  node() {
    const params = new Map<string, unknown>();
    const own: Record<string, unknown> = {
      connect: (to: unknown) => to,
      context: this,
      disconnect: noop,
      getFloatTimeDomainData: noop,
      setPeriodicWave: noop,
      start: noop,
      stop: noop,
    };
    return new Proxy(own, {
      get: (target, key) => {
        if (key in target || typeof key !== "string") {
          return Reflect.get(target, key);
        }
        if (!params.has(key)) {
          params.set(key, param());
        }
        return params.get(key);
      },
    });
  }
  createPeriodicWave() {
    return {};
  }
  createBuffer(channels: number, length: number, sampleRate: number) {
    const data = Array.from(
      { length: channels },
      () => new Float32Array(length)
    );
    return {
      copyToChannel: (source: Float32Array, index: number) =>
        data[index]?.set(source),
      duration: length / sampleRate,
      getChannelData: (index: number) => data[index],
      length,
      numberOfChannels: channels,
      sampleRate,
    };
  }
}
for (const kind of [
  "Analyser",
  "BiquadFilter",
  "BufferSource",
  "ChannelMerger",
  "ChannelSplitter",
  "ConstantSource",
  "Convolver",
  "Delay",
  "DynamicsCompressor",
  "Gain",
  "Oscillator",
  "StereoPanner",
  "WaveShaper",
]) {
  Object.defineProperty(StandInContext.prototype, `create${kind}`, {
    value(this: StandInContext) {
      return this.node();
    },
  });
}

/** Puts the stand-in in the page's place: the global `AudioContext`, and frames that never run. */
export function installStandInAudio() {
  globalThis.AudioContext = StandInContext as unknown as typeof AudioContext;
  globalThis.requestAnimationFrame = () => 0;
  globalThis.cancelAnimationFrame = noop;
}

/** Microseconds per call of `run`, over `rounds` calls after a warm-up of a tenth as many. */
export function perCall(run: (round: number) => void, rounds = 2000) {
  for (let round = 0; round < rounds / 10; round += 1) {
    run(round);
  }
  const start = Bun.nanoseconds();
  for (let round = 0; round < rounds; round += 1) {
    run(round);
  }
  return (Bun.nanoseconds() - start) / rounds / 1000;
}
