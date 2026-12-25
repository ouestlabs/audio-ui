import type { AudioSource } from "@/models/sources";
import { createArrangementPlayer } from "@/registry/lib/arrangement/arrangement-player";
import { createArrangementSession } from "@/registry/lib/arrangement/arrangement-session";
import { assert, check } from "./harness.ts";

const RATE = 48_000;
/** What each half of the arrangement plays, in hertz. */
const LOW = 440;
const HIGH = 1760;
/** How long a half lasts, in beats: eight seconds at 120 bpm. */
const HALF = 16;

const after = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const tone = (id: string, hertz: number): AudioSource => ({
  channels: [
    Float32Array.from(
      { length: 8 * RATE },
      (_, at) => 0.3 * Math.sin((2 * Math.PI * hertz * at) / RATE)
    ),
  ],
  id,
  kind: "audio",
  name: id,
  rate: RATE,
  tempo: 120,
});

/** Runs `listen` on an arrangement of a low tone, then a high one, played out loud: `pitch` is the loudest one heard, in hertz. */
async function heard(
  listen: (playing: {
    pitch: () => number;
    transport: ReturnType<typeof createArrangementSession>["transport"];
  }) => Promise<void>
) {
  const context = new AudioContext({ sampleRate: RATE });
  const session = createArrangementSession({
    context: () => context,
    data: {
      bpm: 120,
      clips: [
        { id: "a", lane: "tones", length: HALF, source: "low", start: 0 },
        { id: "b", lane: "tones", length: HALF, source: "high", start: HALF },
      ],
      length: 2 * HALF,
      sources: [tone("low", LOW), tone("high", HIGH)],
      tracks: [{ id: "tones", name: "Tones" }],
    },
    input: { start: () => Promise.reject(new Error("No input here.")) },
    notes: { start: () => Promise.reject(new Error("No notes here.")) },
  });
  const player = createArrangementPlayer({
    ...session,
    context: () => context,
    devices: () => undefined,
  });
  const analyser = new AnalyserNode(context, {
    fftSize: 4096,
    smoothingTimeConstant: 0,
  });
  player.listen(null, {
    listen: (output) => {
      output.connect(analyser);
      return () => output.disconnect(analyser);
    },
  });
  const bins = new Float32Array(analyser.frequencyBinCount);
  const pitch = () => {
    analyser.getFloatFrequencyData(bins);
    return (bins.indexOf(Math.max(...bins)) * RATE) / analyser.fftSize;
  };
  try {
    await listen({ pitch, transport: session.transport });
  } finally {
    session.transport.stop();
    player.dispose();
    await context.close();
  }
}

/** Whether a pitch heard is `hertz`, give or take what the analyser tells apart. */
const near = (pitch: number, hertz: number) => Math.abs(pitch - hertz) < 24;

check("TRN-004: a seek while it plays is heard where it goes", () =>
  heard(async ({ pitch, transport }) => {
    transport.play();
    await after(900);
    assert(near(pitch(), LOW), `the first half plays ${pitch()} Hz`);
    transport.seek(HALF + 2);
    await after(400);
    assert(near(pitch(), HIGH), `after the seek it plays ${pitch()} Hz`);
  })
);
