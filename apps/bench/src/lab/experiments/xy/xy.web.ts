import { dress } from "@/components/audio-ui/dress";
import { xypadParts, xypadSizes } from "@/components/audio-ui/xypad";
import "@/components/audio-ui/xypad/web";
import type { Parameter } from "@/models/parameter";
import { bindXY } from "@/models/web";

/** The pad as `audio-ui-xypad`, bound to its two parameters. Returns it, and how to take it away. */
export function mountXYElements(into: Element, x: Parameter, y: Parameter) {
  const pad = document.createElement("audio-ui-xypad");
  pad.setAttribute("data-size", "default");
  const control = document.createElement("audio-ui-xypad-control");
  const thumb = document.createElement("audio-ui-xypad-thumb");
  thumb.setAttribute("aria-label", `${x.label} and ${y.label}`);
  control.append(thumb);
  pad.append(control);
  into.append(pad);
  const stop = dress(pad, xypadParts, xypadSizes);
  const unbind = bindXY(pad, x, y);
  return {
    elements: { pad },
    remove: () => {
      unbind();
      stop();
      pad.remove();
    },
  };
}
