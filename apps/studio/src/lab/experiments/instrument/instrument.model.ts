import type { NumberParameter, ToggleParameter } from "@/lib/engine/device";
import { createParameter, type Parameter } from "@/models/parameter";
import {
  createTrigger,
  type NoteTriggerSpec,
  type Trigger,
} from "@/models/trigger";
import { COMPUTER_KEY_MOVES, letterOf } from "@/models/trigger/computer-keys";

/** Four octaves of keys from C2. */
export const KEYBOARD: NoteTriggerSpec = {
  id: "keys",
  kind: "notes",
  label: "Keys",
  max: 84,
  min: 36,
};

/** The octave the computer's keys play, as its C names it: 4 plays from middle C. */
export const OCTAVE: NumberParameter = {
  default: 4,
  id: "octave",
  label: "Octave",
  max: 5,
  min: 2,
  step: 1,
};

/** How hard the computer's keys play, of 127, as a MIDI note's velocity. */
export const VELOCITY: NumberParameter = {
  default: 100,
  id: "velocity",
  label: "Velocity",
  max: 127,
  min: 1,
  step: 1,
};

/** Keeps the notes let go sounding until it is let go, as a sustain pedal does. */
export const HOLD: ToggleParameter = {
  default: false,
  id: "hold",
  kind: "toggle",
  label: "Hold",
};

/** What the instrument is played with: its keys, and the octave, the velocity and the hold of the computer's keys and a MIDI device. */
export interface Playing {
  hold: Parameter;
  keys: Trigger;
  octave: Parameter;
  velocity: Parameter;
}

/** The keys and the bar's parameters, each the agent's too. */
export function createPlaying(confirm?: string): Playing {
  return {
    hold: createParameter(HOLD, { confirm }),
    keys: createTrigger(KEYBOARD, { confirm }),
    octave: createParameter(OCTAVE, { confirm }),
    velocity: createParameter(VELOCITY, { confirm }),
  };
}

/** The letters of the computer's keys that move the octave and the velocity, as the page's `layout` writes them: Z and X, C and V on a QWERTY keyboard, W and X, C and V on an AZERTY one. */
export function movesOf(layout?: ReadonlyMap<string, string>) {
  const key = (code: string) => letterOf(code, layout);
  return {
    octave: [
      key(COMPUTER_KEY_MOVES.octaveDown),
      key(COMPUTER_KEY_MOVES.octaveUp),
    ],
    velocity: [key(COMPUTER_KEY_MOVES.softer), key(COMPUTER_KEY_MOVES.louder)],
  } as const;
}

/** A key of the computer, as the bar shows the ones that move a value. */
export const KBD_CLASS =
  "rounded-xs border px-1 font-mono text-[0.625rem] text-muted-foreground";

/** The keys' look beyond the keyboard's own: the letter of the computer's key that plays one, at its foot, in the key's ink, and in the ink of the held colour while it is held. */
export const COMPUTER_KEY_CLASS =
  "after:pointer-events-none after:absolute after:inset-x-0 after:bottom-1.5 after:text-center after:font-medium after:text-[0.625rem] after:content-[attr(data-computer-key)] after:text-[color-mix(in_oklab,var(--piano-key-black)_55%,transparent)] data-[color=black]:after:text-[color-mix(in_oklab,var(--piano-key-white)_75%,transparent)] data-[selected]:data-[color]:after:text-primary-foreground";
