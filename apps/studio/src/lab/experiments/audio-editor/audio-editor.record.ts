import type { WaveformRecording } from "@/components/audio-ui/waveform/core";

/** What the worklet hands on: each block of the microphone, a copy per channel. */
export const TAP = `registerProcessor("take-tap", class extends AudioWorkletProcessor {
  process([input]) {
    if (input?.length) this.port.postMessage(input.map((channel) => channel.slice()));
    return true;
  }
});`;

/** A take as it is once stopped: its samples, at their rate. */
export interface Take {
  at: number;
  channels: Float32Array[];
  rate: number;
  track: string | null;
}

/** Samples as a 32-bit float WAV. */
export function wavOf(channels: readonly Float32Array[], rate: number) {
  const count = channels.length;
  const length = channels[0]?.length ?? 0;
  const bytes = length * count * 4;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const write = (at: number, text: string) => {
    for (let index = 0; index < text.length; index += 1) {
      view.setUint8(at + index, text.charCodeAt(index));
    }
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 3, true);
  view.setUint16(22, count, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * count * 4, true);
  view.setUint16(32, count * 4, true);
  view.setUint16(34, 32, true);
  write(36, "data");
  view.setUint32(40, bytes, true);
  for (let sample = 0; sample < length; sample += 1) {
    for (let channel = 0; channel < count; channel += 1) {
      view.setFloat32(
        44 + (sample * count + channel) * 4,
        channels[channel]?.[sample] ?? 0,
        true
      );
    }
  }
  return new Blob([view.buffer], { type: "audio/wav" });
}

/** Room for `more` samples past `length`, twice as much each time it runs out. */
function grown(buffer: Float32Array, length: number, more: number) {
  if (length + more <= buffer.length) {
    return buffer;
  }
  const next = new Float32Array(Math.max(buffer.length * 2, length + more));
  next.set(buffer.subarray(0, length));
  return next;
}

/** Records from the microphone: the take as it comes, for the waveform to draw, and its samples once it is stopped. */
export function createRecorder() {
  let recording: WaveformRecording | null = null;
  let stopNow: (() => Take | null) | null = null;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) {
      listener();
    }
  };
  const start = async (at: number, track: string | null) => {
    if (stopNow) {
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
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
    context.createMediaStreamSource(stream).connect(node);
    node.connect(silent).connect(context.destination);
    let buffers: Float32Array[] = [];
    let length = 0;
    let frame = 0;
    const publish = () => {
      frame = 0;
      recording = {
        at,
        channels: buffers,
        length,
        rate: context.sampleRate,
        track,
      };
      tell();
    };
    node.port.onmessage = ({ data }: MessageEvent<Float32Array[]>) => {
      const more = data[0]?.length ?? 0;
      buffers = data.map((block, index) => {
        const buffer = grown(
          buffers[index] ?? new Float32Array(context.sampleRate),
          length,
          more
        );
        buffer.set(block, length);
        return buffer;
      });
      length += more;
      frame ||= requestAnimationFrame(publish);
    };
    publish();
    stopNow = () => {
      cancelAnimationFrame(frame);
      node.port.onmessage = null;
      for (const each of stream.getTracks()) {
        each.stop();
      }
      context.close().catch(() => undefined);
      const take = length
        ? {
            at,
            channels: buffers.map((buffer) => buffer.slice(0, length)),
            rate: context.sampleRate,
            track,
          }
        : null;
      recording = null;
      stopNow = null;
      tell();
      return take;
    };
  };
  return {
    /** The take being recorded, `null` when none is. */
    get: () => recording,
    start,
    /** Stops the take: its samples, or `null` when none came. */
    stop: () => stopNow?.() ?? null,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type Recorder = ReturnType<typeof createRecorder>;
