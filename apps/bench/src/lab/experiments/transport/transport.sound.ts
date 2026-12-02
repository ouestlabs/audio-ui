import { detectTransients } from "@/lib/engine/analysis/beat";
import { detectSilences } from "@/lib/engine/analysis/silence";
import { createSilentPlayer, type Player, playerOf } from "@/models/player";

/** Where audio.js's elements are served from: `bun run audiojs:build` puts them in the bench's public folder, on its own origin, so their engine can start its worker. */
const ELEMENTS = "/audiojs/elements/index.js";

/** What the experiment plays, and how to take it away. */
export interface Audio {
  /** The samples of each channel, as the engine made them. */
  channels: readonly Float32Array[];
  /** Where its sounds start and end, in seconds, as the engine found them. */
  cues: readonly number[];
  /** How long it is, in seconds. */
  duration: number;
  /** Its silences, `[from, to]` in seconds. */
  pauses: readonly (readonly [number, number])[];
}

/** The samples with what the engine finds in them. */
function listened(
  channels: readonly Float32Array[],
  sampleRate: number,
  length: number
): Audio {
  const pauses = detectSilences(channels, sampleRate);
  const found = [
    ...detectTransients(channels, sampleRate),
    ...pauses.map(([from]) => from),
  ];
  return {
    channels,
    cues: found.sort((a, b) => a - b),
    duration: length / sampleRate,
    pauses,
  };
}

export interface Sound {
  /** What plays: audio.js's `<audio-sound>`, or a silent player where their build is not there. */
  player: Player;
  /** The sound's samples, once the engine has made it: what the waveform draws. */
  ready: Promise<Audio | null>;
  remove: () => void;
  /** Where the sound comes from, for the page to say. */
  source: "audio.js" | "silent";
}

/**
 * A sound to play: audio.js's `<audio-sound>` running one of its samples,
 * kept in `into`, and its samples for a waveform to draw. Where their build is
 * not served, a silent player of the same length stands in, so the bar still
 * has something to move.
 */
export async function createSound(into: Element): Promise<Sound> {
  try {
    // An address built at run time: Vite leaves a file of `public/` to the page, and does not bundle it.
    await import(/* @vite-ignore */ new URL(ELEMENTS, location.origin).href);
  } catch {
    return {
      player: createSilentPlayer(8),
      ready: Promise.resolve(null),
      remove: () => undefined,
      source: "silent",
    };
  }
  const sound = document.createElement("audio-sound");
  sound.setAttribute("script", "audio('chime.wav')");
  sound.style.display = "contents";
  into.append(sound);
  const player = playerOf(sound as unknown as Parameters<typeof playerOf>[0]);
  const engine = sound as unknown as {
    output: {
      channels?: Float32Array[];
      sampleRate: number;
      length: number;
    } | null;
    run: () => Promise<unknown>;
  };
  const ready = engine.run().then((): Audio | null => {
    const { output } = engine;
    return output?.channels
      ? listened(output.channels, output.sampleRate, output.length)
      : null;
  });
  return { player, ready, remove: () => sound.remove(), source: "audio.js" };
}
