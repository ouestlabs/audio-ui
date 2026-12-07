import type { Parameter } from "@/models/parameter";
import type { Target, Trigger } from "@/models/trigger";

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

/** The rows of keys that strike a grid of pads, by their place: from Q, from A and from Z, as the pads are laid out. */
const PAD_KEY_ROWS = [
  ["KeyQ", "KeyW", "KeyE", "KeyR"],
  ["KeyA", "KeyS", "KeyD", "KeyF"],
  ["KeyZ", "KeyX", "KeyC", "KeyV"],
] as const;

/**
 * The pad each key strikes, by the key's place, for `pads` laid out `columns`
 * to a row: the first row from Q, the next from A, the third from Z, so the
 * keys sit as the pads do. A pad past the third row or the fourth column has
 * none.
 */
export function padKeysOf(
  pads: readonly string[],
  columns: number
): ReadonlyMap<string, string> {
  const keys = new Map<string, string>();
  for (const [index, pad] of pads.entries()) {
    const code = PAD_KEY_ROWS[Math.floor(index / columns)]?.[index % columns];
    if (code) {
      keys.set(code, pad);
    }
  }
  return keys;
}

/** The letter of the computer's key that strikes each pad of `keys`: what a pad shows and its `aria-keyshortcuts` say. */
export function padKeyLetters(
  keys: ReadonlyMap<string, string>,
  layout?: ReadonlyMap<string, string>
): ReadonlyMap<string, string> {
  return new Map([...keys].map(([code, pad]) => [pad, letterOf(code, layout)]));
}

/**
 * Strikes `trigger` from the computer's keyboard, anywhere in the page `root`
 * is in: the target `strike` gives a key, by its place, at the `velocity` set
 * (of 127), and the move `moves` gives it run once per press. A key held does
 * not strike again, and holds until it is let go; the keys held are let go
 * when the page loses the focus. They come before the page's shortcuts, a
 * field, a menu, a list, a tree, a grid and a dialog keep their keys, and a
 * key with Cmd, Ctrl or Alt is the page's. Returns how to stop, letting go of
 * the keys held.
 */
function listenKeys(
  root: HTMLElement,
  {
    moves,
    strike,
    trigger,
    velocity,
  }: {
    moves: Readonly<Record<string, () => unknown>>;
    strike: (code: string) => Target | undefined;
    trigger: Trigger;
    velocity: Parameter;
  }
): () => void {
  const page = root.ownerDocument;
  // The target each key held struck, so it lets go of it.
  const held = new Map<string, Target>();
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
    const target = strike(event.code);
    if (target !== undefined) {
      event.preventDefault();
      if (event.repeat || held.has(event.code)) {
        return;
      }
      const result = trigger.press(
        target,
        Number(velocity.get()) / 127,
        origin
      );
      if (result.ok) {
        held.set(event.code, target);
      }
      return;
    }
    const move = moves[event.code];
    if (move) {
      event.preventDefault();
      if (!event.repeat) {
        move();
      }
    }
  };

  const letGo = (code: string) => {
    const target = held.get(code);
    if (target !== undefined) {
      held.delete(code);
      trigger.release(target, origin);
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
  const origin = { reason: "computer-key", source: "keyboard" } as const;
  return listenKeys(root, {
    moves: {
      [COMPUTER_KEY_MOVES.octaveDown]: () => octave.nudge(-1, origin),
      [COMPUTER_KEY_MOVES.octaveUp]: () => octave.nudge(1, origin),
      [COMPUTER_KEY_MOVES.softer]: () => velocity.nudge(-VELOCITY_STEP, origin),
      [COMPUTER_KEY_MOVES.louder]: () => velocity.nudge(VELOCITY_STEP, origin),
    },
    strike: (code) => pitchOfComputerKey(code, Number(octave.get())),
    trigger,
    velocity,
  });
}

/**
 * Strikes the pads of `trigger` from the computer's keyboard, anywhere in the
 * page `root` is in: each key of `keys` (by its place, as `padKeysOf` gives
 * them) its pad, at the `velocity` set (of 127), held until it is let go. The
 * page's fields and widgets keep their keys, as for `bindComputerKeys`.
 * Returns how to stop, letting go of the pads held.
 */
export function bindPadKeys(
  root: HTMLElement,
  {
    keys,
    trigger,
    velocity,
  }: {
    keys: ReadonlyMap<string, string>;
    trigger: Trigger;
    velocity: Parameter;
  }
): () => void {
  return listenKeys(root, {
    moves: {},
    strike: (code) => keys.get(code),
    trigger,
    velocity,
  });
}
