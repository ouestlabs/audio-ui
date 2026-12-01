import { dress } from "@/components/audio-ui/dress";
import { padParts } from "@/components/audio-ui/pad";
import "@/components/audio-ui/pad/web";
import { pianoParts, pianoSizes } from "@/components/audio-ui/piano";
import "@/components/audio-ui/piano/web";
import { DRUMS } from "@/lab/experiments/trigger/trigger.model";
import type { Trigger } from "@/models/trigger";
import { bindTrigger } from "@/models/web";

/**
 * The keys and the pads as custom elements, each bound to its trigger.
 * Returns them, and how to take them away.
 */
export function mountTriggerElements(
  into: Element,
  keys: Trigger,
  drums: Trigger
) {
  const piano = document.createElement("audio-ui-piano");
  piano.setAttribute("data-size", "default");
  const pad = document.createElement("audio-ui-pad");
  pad.style.setProperty("--pad-columns", "4");
  for (const each of DRUMS.pads) {
    const item = document.createElement("audio-ui-pad-item");
    item.setAttribute("value", each.id);
    const button = document.createElement("button");
    button.textContent = each.label;
    item.append(button);
    pad.append(item);
  }
  const keyboard = document.createElement("div");
  keyboard.className = "h-32 w-96";
  keyboard.append(piano);
  const grid = document.createElement("div");
  grid.className = "w-72";
  grid.append(pad);
  const row = document.createElement("div");
  row.className = "flex flex-col items-center gap-8";
  row.append(keyboard, grid);
  into.append(row);
  const unbind = [
    dress(piano, pianoParts, pianoSizes),
    dress(pad, padParts),
    bindTrigger(piano, keys),
    bindTrigger(pad, drums),
  ];
  return {
    elements: { pad, piano },
    remove: () => {
      for (const each of unbind) {
        each();
      }
      row.remove();
    },
  };
}
