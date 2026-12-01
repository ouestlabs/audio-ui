import "@/components/audio-ui/xypad/web";
import type { Parameter } from "@/models/parameter";
import { bindXY } from "@/models/web";

/** The pad as `audio-ui-xypad`, bound to its two parameters. Returns it, and how to take it away. */
export function mountXYElements(into: Element, x: Parameter, y: Parameter) {
  const pad = document.createElement("audio-ui-xypad");
  pad.className = "block size-56";
  const control = document.createElement("audio-ui-xypad-control");
  control.className = "relative block size-full rounded-lg border";
  const thumb = document.createElement("audio-ui-xypad-thumb");
  thumb.setAttribute("aria-label", `${x.label} and ${y.label}`);
  control.append(thumb);
  pad.append(control);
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
