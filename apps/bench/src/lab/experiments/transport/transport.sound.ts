import type { WaveformTrack } from "@/components/audio-ui/waveform/core";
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
  /** The sounds it is a mix of, when there are several. */
  tracks?: readonly WaveformTrack[];
}

/** The sounds of the mix, by name, and the script of each. */
const TRACKS = {
  Chime: "audio('chime.wav')",
  Handpan: "audio('handpan.wav')",
};

/** A script of audio.js that plays each of `sounds` beside the others. */
const mixOf = (sounds: Record<string, string>) =>
  Object.entries(sounds)
    .map(([name, code]) => `const ${name.toLowerCase()} = ${code}`)
    .join("\n");

/** What `<audio-sound>` is, past a player. */
type Engine = HTMLElement & {
  output: {
    channels?: Float32Array[];
    sampleRate: number;
    length: number;
  } | null;
  run: () => Promise<unknown>;
};

/** An `<audio-sound>` of `script`, kept in `into`. */
function soundOf(into: Element, script: string) {
  const sound = document.createElement("audio-sound") as Engine;
  sound.setAttribute("script", script);
  sound.style.display = "contents";
  into.append(sound);
  return sound;
}

/** What `sound` comes to, once it is made. */
async function heard(sound: Engine) {
  await sound.run();
  const { output } = sound;
  return output?.channels
    ? listened(output.channels, output.sampleRate, output.length)
    : null;
}

/** Each sound of the mix as a track: run alone, since the mix gives one sound. */
async function tracksOf(into: Element, sounds: Record<string, string>) {
  const tracks: WaveformTrack[] = [];
  for (const [name, script] of Object.entries(sounds)) {
    const sound = soundOf(into, script);
    // One at a time: the engine drops a run for a newer one.
    // biome-ignore lint/performance/noAwaitInLoops: see above
    const audio = await heard(sound).finally(() => sound.remove());
    if (audio) {
      tracks.push({ ...audio, name });
    }
  }
  return tracks;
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
 * A sound to play: audio.js's `<audio-sound>` running one of its samples, or
 * a mix of two with `several`,
 * kept in `into`, and its samples for a waveform to draw. Where their build is
 * not served, a silent player of the same length stands in, so the bar still
 * has something to move.
 */
export async function createSound(
  into: Element,
  several = false
): Promise<Sound> {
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
  const sound = soundOf(into, several ? mixOf(TRACKS) : TRACKS.Chime);
  const player = playerOf(sound as unknown as Parameters<typeof playerOf>[0]);
  const made = async () => {
    const audio = await heard(sound);
    return audio && several
      ? { ...audio, tracks: await tracksOf(into, TRACKS) }
      : audio;
  };
  return {
    player,
    ready: made(),
    remove: () => sound.remove(),
    source: "audio.js",
  };
}
