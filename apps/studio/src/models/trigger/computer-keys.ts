import type { Parameter } from "@/models/parameter";
import type { Trigger } from "@/models/trigger";

/**
 * The keys of a computer's keyboard that play an octave, by their place on it
 * (`KeyboardEvent.code`, the same on a QWERTY, an AZERTY or a QWERTZ
 * keyboard): the white keys on the row from A, the black keys on the row
 * above, each the semitones above the octave's C it plays.
 */
export const COMPUTER_KEYS: Readonly<Record<string, number>> = Object.freeze({
  KeyA: 0,
  KeyD: 4,
  KeyE: 3,
  KeyF: 5,
  KeyG: 7,
  KeyH: 9,
  KeyJ: 11,
  KeyK: 12,
  KeyS: 2,
  KeyT: 6,
  KeyU: 10,
  KeyW: 1,
  KeyY: 8,
});

/** The keys that move the octave and the velocity, by their place: Z and X, C and V on a QWERTY keyboard. */
export const COMPUTER_KEY_MOVES = Object.freeze({
  louder: "KeyV",
  octaveDown: "KeyZ",
  octaveUp: "KeyX",
  softer: "KeyC",
});

/** How far C and V move the velocity, of 127. */
const VELOCITY_STEP = 20;

/** What keeps the keys typed in it: a field, and a menu, a list, a tree or a grid, which pick by letter. */
const KEEPS_KEYS =
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"]), textarea, select, [contenteditable=""], [contenteditable="true"], [role="menu"], [role="listbox"], [role="tree"], [role="grid"], [role="dialog"]';

/** The C an octave starts on, as its number names it: 4 is middle C, MIDI 60. */
export const cOfOctave = (octave: number) => 12 * (octave + 1);

/** The pitch the key at `code` plays from the octave's C, or `undefined` for a key that plays none. */
export function pitchOfComputerKey(code: string, octave: number) {
  const semitones = COMPUTER_KEYS[code];
  return semitones === undefined ? undefined : cOfOctave(octave) + semitones;
}

/** The key that plays `pitch` from the octave's C, as its place names it, or `undefined`. */
export function computerKeyOf(pitch: number, octave: number) {
  const semitones = pitch - cOfOctave(octave);
  return Object.keys(COMPUTER_KEYS).find(
    (code) => COMPUTER_KEYS[code] === semitones
  );
}

/** The letter the page's keyboard writes with the key at `code`, by its `layout` when the browser tells it, its QWERTY letter until then. */
export function letterOf(code: string, layout?: ReadonlyMap<string, string>) {
  return (layout?.get(code) ?? code.replace("Key", "")).toUpperCase();
}

/** The letter of the computer's key that plays each pitch, from the octave's C: what the keys of a keyboard show and their `aria-keyshortcuts` say. */
export function computerKeyLetters(
  octave: number,
  layout?: ReadonlyMap<string, string>
): ReadonlyMap<number, string> {
  return new Map(
    Object.entries(COMPUTER_KEYS).map(([code, semitones]) => [
      cOfOctave(octave) + semitones,
      letterOf(code, layout),
    ])
  );
}

/** The page's keyboard layout, the letter of each key by its place, where the browser tells it; `undefined` elsewhere. */
export async function keyboardLayout(): Promise<
  ReadonlyMap<string, string> | undefined
> {
  const keyboard = (
    globalThis.navigator as
      | (Navigator & {
          keyboard?: {
            getLayoutMap?: () => Promise<ReadonlyMap<string, string>>;
          };
        })
      | undefined
  )?.keyboard;
  return await keyboard?.getLayoutMap?.().catch(() => undefined);
}

/**
 * Plays `trigger` from the computer's keyboard, anywhere in the page `root` is
 * in: the row from A plays an octave from the C `octave` names, its keys read
 * by their place so every layout plays the same notes, at the `velocity` set
 * (of 127); Z and X move the octave down and up, C and V the velocity. A key
 * held does not strike again, and plays until it is let go, the octave moved
 * meanwhile or not; the keys held are let go when the page loses the focus.
 * They come before the page's shortcuts, as an instrument's keyboard does: a
 * shortcut of the page on D yields while D plays. A field, a menu, a list, a
 * tree, a grid and a dialog keep their keys, and a key with Cmd, Ctrl or Alt
 * is the page's. Returns how to stop, letting go of the keys held.
 */
export function bindComputerKeys(
  root: HTMLElement,
  {
    octave,
    trigger,
    velocity,
  }: { octave: Parameter; trigger: Trigger; velocity: Parameter }
): () => void {
  const page = root.ownerDocument;
  // The pitch each key held plays, so it lets go of the note it struck.
  const held = new Map<string, number>();
  const origin = { reason: "computer-key", source: "keyboard" } as const;

  const playing = (event: KeyboardEvent) =>
    !(
      event.defaultPrevented ||
      event.isComposing ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      (event.target instanceof Element && event.target.closest(KEEPS_KEYS))
    );

  const down = (event: KeyboardEvent) => {
    if (!playing(event)) {
      return;
    }
    const at = Number(octave.get());
    const pitch = pitchOfComputerKey(event.code, at);
    if (pitch !== undefined) {
      event.preventDefault();
      if (event.repeat || held.has(event.code)) {
        return;
      }
      const result = trigger.press(pitch, Number(velocity.get()) / 127, origin);
      if (result.ok) {
        held.set(event.code, pitch);
      }
      return;
    }
    const moves: Record<string, () => unknown> = {
      [COMPUTER_KEY_MOVES.octaveDown]: () => octave.nudge(-1, origin),
      [COMPUTER_KEY_MOVES.octaveUp]: () => octave.nudge(1, origin),
      [COMPUTER_KEY_MOVES.softer]: () => velocity.nudge(-VELOCITY_STEP, origin),
      [COMPUTER_KEY_MOVES.louder]: () => velocity.nudge(VELOCITY_STEP, origin),
    };
    const move = moves[event.code];
    if (move) {
      event.preventDefault();
      if (!event.repeat) {
        move();
      }
    }
  };

  const letGo = (code: string) => {
    const pitch = held.get(code);
    if (pitch !== undefined) {
      held.delete(code);
      trigger.release(pitch, origin);
    }
  };
  const up = (event: KeyboardEvent) => letGo(event.code);
  const letAllGo = () => {
    for (const code of [...held.keys()]) {
      letGo(code);
    }
  };
  const hidden = () => {
    if (page.visibilityState === "hidden") {
      letAllGo();
    }
  };

  const view = page.defaultView;
  // Heard first, so a shortcut of the page on the same letter sees the key answered.
  page.addEventListener("keydown", down, { capture: true });
  page.addEventListener("keyup", up, { capture: true });
  page.addEventListener("visibilitychange", hidden);
  view?.addEventListener("blur", letAllGo);
  return () => {
    page.removeEventListener("keydown", down, { capture: true });
    page.removeEventListener("keyup", up, { capture: true });
    page.removeEventListener("visibilitychange", hidden);
    view?.removeEventListener("blur", letAllGo);
    letAllGo();
  };
}
