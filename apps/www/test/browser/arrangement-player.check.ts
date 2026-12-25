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
/** From what level on a sample is heard, and how long none is before a sound starts, in seconds. */
const HEARD = 0.005;
const SILENCE = 0.1;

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

/** Posts the frame each block it hears starts at, with the block. */
const TAP = `registerProcessor("tap", class extends AudioWorkletProcessor {
  process([input]) {
    if (input[0]) this.port.postMessage([currentFrame, input[0].slice()]);
    return true;
  }
});`;

/**
 * Runs `listen` on an arrangement of a low tone, then a high one, and a track
 * of keys with no clip, played out loud by a player whose audio is not made
 * yet, on a context asleep: `pitch` is the loudest one heard, in hertz,
 * `level` how loud it is, and `starts` when each sound that came after a
 * silence began, in seconds of the audio clock.
 */
async function heard(
  listen: (playing: {
    level: () => number;
    pitch: () => number;
    player: ReturnType<typeof createArrangementPlayer>;
    starts: () => number[];
    transport: ReturnType<typeof createArrangementSession>["transport"];
  }) => Promise<void>
) {
  const context = new AudioContext({ sampleRate: RATE });
  await context.audioWorklet.addModule(
    URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }))
  );
  await context.suspend();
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
      tracks: [
        { id: "tones", name: "Tones" },
        { id: "keys", kind: "midi", name: "Keys" },
      ],
    },
    input: { start: () => Promise.reject(new Error("No input here.")) },
    notes: { start: () => Promise.reject(new Error("No notes here.")) },
  });
  const player = createArrangementPlayer({
    ...session,
    context: () => context,
    devices: () => undefined,
    // Held as long as its key is.
    instrument: "organ",
  });
  const analyser = new AnalyserNode(context, {
    fftSize: 4096,
    smoothingTimeConstant: 0,
  });
  const tap = new AudioWorkletNode(context, "tap", {
    channelCount: 1,
    channelCountMode: "explicit",
    numberOfOutputs: 0,
  });
  const blocks: [frame: number, samples: Float32Array][] = [];
  tap.port.onmessage = ({ data }) => blocks.push(data);
  player.listen(null, {
    listen: (output) => {
      output.connect(analyser);
      output.connect(tap);
      return () => {
        output.disconnect(analyser);
        output.disconnect(tap);
      };
    },
  });
  const bins = new Float32Array(analyser.frequencyBinCount);
  const wave = new Float32Array(analyser.fftSize);
  const pitch = () => {
    analyser.getFloatFrequencyData(bins);
    return (bins.indexOf(Math.max(...bins)) * RATE) / analyser.fftSize;
  };
  const level = () => {
    analyser.getFloatTimeDomainData(wave);
    return Math.max(...wave.map(Math.abs));
  };
  const starts = () => {
    let last = Number.NEGATIVE_INFINITY;
    return blocks.flatMap(([frame, samples]) =>
      [...samples].flatMap((sample, index) => {
        if (Math.abs(sample) < HEARD) {
          return [];
        }
        const at = (frame + index) / RATE;
        const quiet = at - last;
        last = at;
        return quiet > SILENCE ? [at] : [];
      })
    );
  };
  try {
    await listen({
      level,
      pitch,
      player,
      starts,
      transport: session.transport,
    });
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

check(
  "REC-005: the first count-in waits for the audio, clicks evenly and plays on its beat",
  () =>
    heard(async ({ pitch, starts, transport }) => {
      transport.countIn(1);
      transport.play({}, { countIn: true });
      await after(3500);
      const [first = 0, ...rest] = starts();
      // Three more clicks, then the low tone, half a second apart.
      assert(
        rest.length === 4 &&
          rest.every(
            (at, index) => Math.abs(at - first - (index + 1) / 2) < 0.003
          ),
        `after the first click it sounds at ${rest.map((at) => (at - first).toFixed(3))}`
      );
      assert(near(pitch(), LOW), `after its clicks it plays ${pitch()} Hz`);
    })
);

check("TRN-004: a seek while it counts in is heard where it goes", () =>
  heard(async ({ pitch, transport }) => {
    transport.countIn(1);
    transport.play({}, { countIn: true });
    await after(1000);
    transport.seek(HALF + 2);
    await after(2500);
    assert(transport.state().playing, "the count-in is not over");
    assert(near(pitch(), HIGH), `after the seek it plays ${pitch()} Hz`);
  })
);

check("REC-003: the first key pressed sounds until it is let go", () =>
  heard(async ({ level, player }) => {
    player.monitor(["keys"], { on: true, pitch: 60, velocity: 0.9 });
    await after(1500);
    assert(level() > HEARD, `held, it sounds at ${level()}`);
    player.monitor(["keys"], { on: false, pitch: 60, velocity: 0 });
    await after(1000);
    assert(level() < HEARD, `let go, it sounds at ${level()}`);
  })
);
