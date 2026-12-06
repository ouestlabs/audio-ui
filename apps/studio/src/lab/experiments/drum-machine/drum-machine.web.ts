import "@/components/audio-ui/pad/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import {
  BAR_ROW_CLASS,
  KIT_NAME,
  KIT_NAME_CLASS,
  type Kit,
  PAD_COLUMNS,
  PAD_KEY_CLASS,
  PAD_KEYS,
  PADS,
  PADS_AREA_CLASS,
} from "@/lab/experiments/drum-machine/drum-machine.model";
import {
  bindPadKeys,
  keyboardLayout,
  padKeyLetters,
} from "@/models/trigger/computer-keys";
import { bindParameter, bindTrigger } from "@/models/web";

/** An element of `tag` with `classes`, holding `children`. */
function tag(name: string, classes: string, children: (Node | string)[] = []) {
  const element = document.createElement(name);
  element.className = classes;
  element.append(...children);
  return element;
}

/** The bar as custom elements, as the React one is: the kit's name and the velocity. Returns how to take it away. */
export function mountDrumMachineBarElements(
  into: Element,
  { velocity }: Pick<Kit, "velocity">
) {
  const input = parameterField(velocity.label);
  const unbind = bindParameter(input, velocity, "field");
  const bar = tag("div", BAR_ROW_CLASS, [
    tag("span", KIT_NAME_CLASS, [KIT_NAME]),
    tag("div", "w-32", [input]),
  ]);
  into.append(bar);
  return {
    remove: () => {
      unbind();
      bar.remove();
    },
  };
}

/**
 * The pads as custom elements, as the React ones are: three to a row, each
 * with the letter of the computer's key that strikes it, which strike them
 * over the page. Returns them, and how to take them away.
 */
export function mountDrumMachineElements(
  into: Element,
  { pads, velocity }: Kit
) {
  const pad = document.createElement("audio-ui-pad");
  pad.setAttribute("columns", String(PAD_COLUMNS));
  pad.style.setProperty("--pad-columns", String(PAD_COLUMNS));
  const buttons = PADS.pads.map((each) => {
    const item = document.createElement("audio-ui-pad-item");
    item.setAttribute("value", each.id);
    const button = tag("button", PAD_KEY_CLASS, [each.label]);
    item.append(button);
    pad.append(item);
    return { button, id: each.id };
  });
  // The letter of the computer's key that strikes each pad, on it.
  const mark = (layout?: ReadonlyMap<string, string>) => {
    const letters = padKeyLetters(PAD_KEYS, layout);
    for (const { button, id } of buttons) {
      const letter = letters.get(id);
      if (letter) {
        button.setAttribute("aria-keyshortcuts", letter);
        button.dataset.computerKey = letter;
      }
    }
  };
  mark();
  keyboardLayout().then(mark);
  const panel = tag("div", "flex h-full", [tag("div", PADS_AREA_CLASS, [pad])]);
  into.append(panel);
  const unbind = [
    bindTrigger(pad, pads),
    bindPadKeys(panel, { keys: PAD_KEYS, trigger: pads, velocity }),
  ];
  return {
    elements: { pad },
    remove: () => {
      for (const each of unbind) {
        each();
      }
      panel.remove();
    },
  };
}
