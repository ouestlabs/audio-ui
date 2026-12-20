import { webAudio } from "@/lib/web-audio";

/** A call made on a param of the stand-in: the method's name, then its arguments. */
type ParamCall = [string, ...unknown[]];

/** What an AudioParam of the stand-in takes: anything, as itself, each call written in `log`, a value set at once as `value`. */
function fakeParam(log: ParamCall[]) {
  const called =
    (name: string) =>
    (...args: unknown[]) => {
      log.push([name, ...args]);
      return param;
    };
  let value = 0;
  const param = {
    cancelAndHoldAtTime: called("cancelAndHoldAtTime"),
    cancelScheduledValues: called("cancelScheduledValues"),
    exponentialRampToValueAtTime: called("exponentialRampToValueAtTime"),
    linearRampToValueAtTime: called("linearRampToValueAtTime"),
    setTargetAtTime: called("setTargetAtTime"),
    setValueAtTime: called("setValueAtTime"),
    get value() {
      return value;
    },
    set value(next: number) {
      value = next;
      log.push(["value", next]);
    },
  };
  return param;
}

/**
 * The page's audio in a test, which has none: a stand-in whose nodes take
 * whatever the synth asks of them, its analysers giving the samples `heard`
 * holds, the left channel's first. It is the context `webAudio` gives too,
 * which keeps the one it made for as long as the page is: a test's own ends
 * with it. Gives how to take it away, and counts of what it was asked.
 */
export function fakeAudio() {
  const heard = [0, 0];
  const log: ParamCall[] = [];
  const noop = () => undefined;
  let started = 0;
  const start = () => {
    started += 1;
  };
  let stopped = 0;
  const stop = () => {
    stopped += 1;
  };
  class FakeAudioContext {
    currentTime = 0;
    destination = this.node();
    sampleRate = 48_000;
    #analysers = 0;
    close = async () => undefined;
    resume = async () => undefined;
    /** A node of any kind: its methods do nothing, each of its params is one. */
    node(own: Record<string, unknown> = {}) {
      const params = new Map<string, unknown>();
      return new Proxy(
        {
          connect: (to: unknown) => to,
          context: this,
          disconnect: noop,
          setPeriodicWave: noop,
          start,
          stop,
          ...own,
        },
        {
          get: (target, key) => {
            if (key in target || typeof key !== "string") {
              return Reflect.get(target, key);
            }
            if (!params.has(key)) {
              params.set(key, fakeParam(log));
            }
            return params.get(key);
          },
        }
      );
    }
    createAnalyser() {
      const channel = this.#analysers;
      this.#analysers += 1;
      return this.node({
        fftSize: 4,
        getFloatTimeDomainData: (buffer: Float32Array) =>
          buffer.fill(heard[channel]),
      });
    }
    createBuffer(channels: number, length: number, sampleRate: number) {
      const data = Array.from(
        { length: channels },
        () => new Float32Array(length)
      );
      return {
        duration: length / sampleRate,
        copyToChannel: (source: Float32Array, index: number) =>
          data[index]?.set(source),
        getChannelData: (index: number) => data[index],
        length,
        numberOfChannels: channels,
        sampleRate,
      };
    }
    createBiquadFilter() {
      return this.node();
    }
    createBufferSource() {
      return this.node();
    }
    createChannelMerger() {
      return this.node();
    }
    createChannelSplitter() {
      return this.node();
    }
    createConvolver() {
      return this.node();
    }
    createConstantSource() {
      return this.node();
    }
    createDelay() {
      return this.node();
    }
    createDynamicsCompressor() {
      return this.node();
    }
    createGain() {
      return this.node();
    }
    createOscillator() {
      return this.node();
    }
    createPeriodicWave() {
      return {};
    }
    createStereoPanner() {
      return this.node();
    }
    createWaveShaper() {
      return this.node();
    }
  }
  const before = globalThis.AudioContext;
  globalThis.AudioContext = FakeAudioContext as unknown as typeof AudioContext;
  const context = new AudioContext();
  webAudio.getContext = () => context;
  return {
    heard,
    remove: () => {
      globalThis.AudioContext = before;
      // The one of its class again.
      Reflect.deleteProperty(webAudio, "getContext");
    },
    /** The calls made on any param with the method `name`, each its arguments. */
    calls: (name: string) =>
      log.filter(([called]) => called === name).map(([, ...args]) => args),
    /** How many sources started: an oscillator or a buffer each. */
    started: () => started,
    /** How many sources were told to stop: a note let go, or its voice taken by another. */
    stopped: () => stopped,
  };
}
