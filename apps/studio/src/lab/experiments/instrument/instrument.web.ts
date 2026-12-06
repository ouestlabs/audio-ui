import "@ui-sdk/web/toggle";
import "@/components/audio-ui/piano/web";
import { polySynthDevice } from "@/components/audio-ui/devices/poly-synth/device";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import { toggleVariants } from "@/components/ui/toggle";
import {
  COMPUTER_KEY_CLASS,
  KBD_CLASS,
  movesOf,
  type Playing,
} from "@/lab/experiments/instrument/instrument.model";
import { cn } from "@/lib/utils";
import type { Parameter } from "@/models/parameter";
import {
  bindComputerKeys,
  computerKeyLetters,
  keyboardLayout,
} from "@/models/trigger/computer-keys";
import { bindParameter, bindToggle, bindTrigger } from "@/models/web";

/** An element of `tag` with `classes`, holding `children`. */
function tag(name: string, classes: string, children: (Node | string)[] = []) {
  const element = document.createElement(name);
  element.className = classes;
  element.append(...children);
  return element;
}

/**
 * The instrument as custom elements, as in React: its bar (the octave and the
 * velocity of the computer's keys in `ui-number-input`s, Hold in a
 * `ui-toggle`), what it is, and `audio-ui-piano` across it, the keys the
 * computer's keys play marked with their letter; the computer's keys play it
 * over the page. Returns its elements, and how to take it away.
 */
export function mountInstrumentElements(
  into: Element,
  { hold, keys, octave, velocity }: Playing
) {
  let layout: ReadonlyMap<string, string> | undefined;
  const unbind: (() => void)[] = [];

  const kbds = new Map<Parameter, HTMLElement[]>();
  const field = (parameter: Parameter) => {
    const input = parameterField(parameter.label);
    unbind.push(bindParameter(input, parameter, "field"));
    const hints = [tag("kbd", KBD_CLASS), tag("kbd", KBD_CLASS)];
    kbds.set(parameter, hints);
    return tag("div", "flex items-center gap-1.5", [
      tag("div", "w-32", [input]),
      ...hints,
    ]);
  };
  const button = tag("button", cn(toggleVariants({ variant: "outline" })), [
    "Hold",
  ]);
  button.setAttribute("type", "button");
  const toggle = tag("ui-toggle", "", [button]);
  unbind.push(bindToggle(toggle, hold));
  const bar = tag(
    "div",
    "flex shrink-0 items-center gap-6 border-b bg-background px-3 py-2",
    [
      tag("div", "flex items-center gap-4", [
        field(octave),
        field(velocity),
        toggle,
      ]),
    ]
  );

  const about = tag(
    "div",
    "flex min-h-0 flex-1 items-center justify-center p-6",
    [
      tag("div", "flex max-w-md flex-col gap-1 text-center", [
        tag("span", "font-medium", [polySynthDevice.name]),
        tag("p", "text-muted-foreground text-sm", [
          polySynthDevice.description,
        ]),
      ]),
    ]
  );

  const piano = tag("audio-ui-piano", "h-full");
  unbind.push(bindTrigger(piano, keys));
  const panel = tag("div", "flex h-full w-full flex-col", [
    bar,
    about,
    tag("div", "h-56 shrink-0 border-t p-3", [piano]),
  ]);
  into.append(panel);

  // The letters of the computer's keys: on the keys they play, and beside the values they move.
  const mark = () => {
    const letters = computerKeyLetters(Number(octave.get()), layout);
    for (const key of piano.querySelectorAll('[data-slot="piano-key"]')) {
      if (!key.hasAttribute("data-computer-keyed")) {
        key.setAttribute("data-computer-keyed", "");
        key.setAttribute(
          "class",
          cn(key.getAttribute("class"), COMPUTER_KEY_CLASS)
        );
      }
      const pitch = Number(
        key.closest("audio-ui-piano-key")?.getAttribute("pitch")
      );
      const letter = letters.get(pitch);
      for (const name of ["aria-keyshortcuts", "data-computer-key"]) {
        if (letter) {
          key.setAttribute(name, letter);
        } else {
          key.removeAttribute(name);
        }
      }
    }
    const moves = movesOf(layout);
    for (const [parameter, moveLetters] of [
      [octave, moves.octave],
      [velocity, moves.velocity],
    ] as const) {
      for (const [index, hint] of (kbds.get(parameter) ?? []).entries()) {
        hint.textContent = moveLetters[index] ?? "";
      }
    }
  };
  mark();
  queueMicrotask(mark);
  // The keyboard draws its keys as it connects, and again as its pitches change.
  const drawn = new MutationObserver(mark);
  drawn.observe(piano, { childList: true, subtree: true });
  unbind.push(
    () => drawn.disconnect(),
    octave.subscribe(mark),
    bindComputerKeys(panel, { octave, trigger: keys, velocity })
  );
  keyboardLayout().then((found) => {
    layout = found;
    mark();
  });

  return {
    elements: { piano, toggle },
    remove: () => {
      for (const each of unbind) {
        each();
      }
      panel.remove();
    },
  };
}
