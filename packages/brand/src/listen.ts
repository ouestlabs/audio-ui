/**
 * Whether the page sounds: every node connected to a context's speakers is
 * also connected to one analyser per context, which the page never hears, so
 * a mark can turn while sound comes out whatever made it, a preview, a
 * device or a sample, with nothing to tell it. The sound's own path does not
 * change.
 */

/** About -60 dB: below it, silence. */
const SILENCE = 0.001;
/** The analyser's window, the most it holds (about 0.7 s at 48 kHz): read every POLL, it misses no hit, and a sound is heard a moment after it ends. */
const WINDOW = 32_768;
const POLL = 250;

const taps = new Map<AudioContext, AnalyserNode>();

function tapOf(context: AudioContext) {
  let tap = taps.get(context);
  if (!tap) {
    tap = new AnalyserNode(context, { fftSize: WINDOW });
    taps.set(context, tap);
  }
  return tap;
}

let patched = false;

/** Taps what is connected to a context's speakers from now on: call it before sound is made, as the wordmark's module does when it loads. */
export function tapSpeakers() {
  if (patched || typeof AudioNode === "undefined") {
    return;
  }
  patched = true;
  const { connect, disconnect } = AudioNode.prototype;
  AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
    const made = Reflect.apply(connect, this, args);
    const [to, output] = args;
    if (
      to instanceof AudioDestinationNode &&
      this.context instanceof AudioContext
    ) {
      Reflect.apply(connect, this, [tapOf(this.context), output ?? 0]);
    }
    return made;
  } as typeof connect;
  AudioNode.prototype.disconnect = function (
    this: AudioNode,
    ...args: unknown[]
  ) {
    Reflect.apply(disconnect, this, args);
    const tap =
      args[0] instanceof AudioDestinationNode &&
      this.context instanceof AudioContext
        ? taps.get(this.context)
        : undefined;
    if (tap) {
      try {
        Reflect.apply(disconnect, this, [tap]);
      } catch {
        // Not connected to it: nothing to undo.
      }
    }
  } as typeof disconnect;
}

/** Calls `onChange` when the page starts or stops sounding, until the function it returns is called. */
export function listenForSound(onChange: (sounding: boolean) => void) {
  tapSpeakers();
  const samples = new Float32Array(WINDOW);
  let sounding = false;
  const timer = setInterval(() => {
    let heard = false;
    for (const [context, tap] of taps) {
      if (context.state === "closed") {
        taps.delete(context);
      } else if (context.state === "running" && !heard) {
        tap.getFloatTimeDomainData(samples);
        heard = samples.some((sample) => Math.abs(sample) > SILENCE);
      }
    }
    if (heard !== sounding) {
      sounding = heard;
      onChange(heard);
    }
  }, POLL);
  return () => clearInterval(timer);
}
