import "@/components/audio-ui/pad/web";
import "@/components/audio-ui/sequencer/web";
import { parameterField } from "@/components/audio-ui/parameter-field/web";
import {
  BAR_ROW_CLASS,
  GRID_AREA_CLASS,
  GRID_CLASS,
  type Kit,
  PAD_CLASS,
  PAD_COLUMNS,
  PAD_KEYS,
  PADS,
  PADS_AREA_CLASS,
  playheadOf,
  rowOf,
  TRANSPORT_AREA_CLASS,
  VELOCITY_AREA_CLASS,
} from "@/lab/experiments/drum-machine/drum-machine.model";
import { transportBarElement } from "@/lab/experiments/transport-bar.web";
import {
  bindTransportKeys,
  transportSwitchKeys,
} from "@/models/arrangement/transport-keys";
import {
  bindPadKeys,
  keyboardLayout,
  padKeyLetters,
} from "@/models/trigger/computer-keys";
import { bindParameter, bindSequence, bindTrigger } from "@/models/web";

/** An element of `tag` with `classes`, holding `children`. */
function tag(name: string, classes: string, children: (Node | string)[] = []) {
  const element = document.createElement(name);
  element.className = classes;
  element.append(...children);
  return element;
}

/** The bar as custom elements, as the React one is: the velocity and the transport. Returns how to take it away. */
export function mountDrumMachineBarElements(
  into: Element,
  { meter, transport, velocity }: Pick<Kit, "meter" | "transport" | "velocity">
) {
  const input = parameterField(velocity.label);
  const unbind = bindParameter(input, velocity, "field");
  const transportBar = transportBarElement({
    meter,
    shortcuts: transportSwitchKeys,
    transport,
  });
  const bar = tag("div", BAR_ROW_CLASS, [
    tag("div", VELOCITY_AREA_CLASS, [input]),
    tag("div", TRANSPORT_AREA_CLASS, [transportBar.element]),
  ]);
  into.append(bar);
  return {
    remove: () => {
      unbind();
      transportBar.remove();
      bar.remove();
    },
  };
}

/**
 * The pads and the pattern as custom elements, as the React ones are: the
 * pads three to a row, each with the letter of the computer's key that
 * strikes it, which strike them over the page, the one chosen edged; beside
 * them the grid, a row of steps per pad, the velocities of the pad chosen
 * under its row, the step the transport plays marked; the transport's keys
 * over the page. Returns them, and how to take them away.
 */
export function mountDrumMachineElements(
  into: Element,
  { chosen, meter, pads, pattern, transport, velocity }: Kit
) {
  const pad = document.createElement("audio-ui-pad");
  pad.setAttribute("columns", String(PAD_COLUMNS));
  pad.style.setProperty("--pad-columns", String(PAD_COLUMNS));
  const buttons = PADS.pads.map((each) => {
    const item = document.createElement("audio-ui-pad-item");
    item.setAttribute("value", each.id);
    const button = tag("button", PAD_CLASS, [each.label]);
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
  const sequencer = document.createElement("audio-ui-sequencer");
  sequencer.setAttribute("aria-label", pattern.label);
  sequencer.setAttribute(
    "row-labels",
    JSON.stringify(pattern.lanes().map((lane) => lane.label))
  );
  sequencer.setAttribute("beat-every", "4");
  sequencer.setAttribute("class", GRID_CLASS);
  sequencer.setAttribute("size", "sm");
  sequencer.toggleAttribute("shade-by-velocity", true);
  // The step the transport plays, a source and not an attribute.
  Object.assign(sequencer, { source: playheadOf(transport) });
  // The pad chosen, edged on the pads, its velocities under its row.
  const choose = () => {
    const picked = chosen.get();
    sequencer.setAttribute("velocity-row", String(rowOf(picked)));
    for (const { button, id } of buttons) {
      button.toggleAttribute("data-chosen", id === picked);
    }
  };
  choose();
  const panel = tag("div", "flex h-full", [
    tag("div", PADS_AREA_CLASS, [pad]),
    tag("div", GRID_AREA_CLASS, [sequencer]),
  ]);
  into.append(panel);
  const unbind = [
    bindTrigger(pad, pads),
    bindPadKeys(panel, { keys: PAD_KEYS, trigger: pads, velocity }),
    bindSequence(sequencer, pattern),
    bindTransportKeys(panel, { meter, transport }),
    chosen.subscribe(choose),
  ];
  return {
    elements: { pad, sequencer },
    remove: () => {
      for (const each of unbind) {
        each();
      }
      panel.remove();
    },
  };
}
