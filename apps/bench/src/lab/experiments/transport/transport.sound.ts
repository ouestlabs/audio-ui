import { createSilentPlayer, type Player, playerOf } from "@/models/player";

/** Where audio.js's elements are served from: `bun run audiojs:build` puts them in the bench's public folder, on its own origin, so their engine can start its worker. */
const ELEMENTS = "/audiojs/elements/index.js";

/** What the experiment plays, and how to take it away. */
export interface Sound {
  /** What plays: audio.js's `<audio-sound>`, or a silent player where their build is not there. */
  player: Player;
  remove: () => void;
  /** Where the sound comes from, for the page to say. */
  source: "audio.js" | "silent";
}

/**
 * A sound to play, with its picture: audio.js's `<audio-sound>` running one of
 * its samples, and their `<audio-wave>` drawn in `into`. Where their build is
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
      remove: () => undefined,
      source: "silent",
    };
  }
  const sound = document.createElement("audio-sound");
  sound.setAttribute("script", "audio('chime.wav')");
  sound.style.display = "contents";
  const wave = document.createElement("audio-wave");
  wave.className = "block text-primary";
  // Their element sizes itself to 96px by its own rule: the picture takes the room there is, so it is told.
  Object.assign(wave.style, { height: "100%", width: "100%" });
  sound.append(wave);
  into.append(sound);
  const player = playerOf(sound as unknown as Parameters<typeof playerOf>[0]);
  (sound as unknown as { run: () => Promise<unknown> }).run();
  return { player, remove: () => sound.remove(), source: "audio.js" };
}
