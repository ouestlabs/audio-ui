import "@/components/audio-ui/pad/web";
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
  piano.className = "block h-32 w-96";
  const pad = document.createElement("audio-ui-pad");
  pad.className = "grid w-72 grid-cols-4 gap-2";
  for (const each of DRUMS.pads) {
    const item = document.createElement("audio-ui-pad-item");
    item.setAttribute("value", each.id);
    const button = document.createElement("button");
    button.textContent = each.label;
    item.append(button);
    pad.append(item);
  }
  const row = document.createElement("div");
  row.className = "flex flex-col items-center gap-8";
  row.append(piano, pad);
  into.append(row);
  const unbind = [bindTrigger(piano, keys), bindTrigger(pad, drums)];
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
