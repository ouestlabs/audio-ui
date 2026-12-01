import "@/components/audio-ui/xypad/web";
import type { Parameter } from "@/models/parameter";
import { bindXY } from "@/models/web";

/** The pad as `audio-ui-xypad`, bound to its two parameters. Returns it, and how to take it away. */
export function mountXYElements(into: Element, x: Parameter, y: Parameter) {
  // A pad written with no parts draws the React pad's own, and names its thumb.
  const pad = document.createElement("audio-ui-xypad");
  pad.setAttribute("aria-label", `${x.label} and ${y.label}`);
  into.append(pad);
  const unbind = bindXY(pad, x, y);
  return {
    elements: { pad },
    remove: () => {
      unbind();
      pad.remove();
    },
  };
}
