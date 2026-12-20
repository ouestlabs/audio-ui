import { padParts } from "@/registry/bases/audio-ui/elements/pad-parts";
import { dress, wear } from "@/registry/bases/audio-ui/elements/web/dress";
import { parts } from "@/registry/primitives/pad/web";

/**
 * The styled pads as custom elements: an `audio-ui-pad` and the
 * `audio-ui-pad-item`s in it wear the React pads' classes, `columns` to a row
 * (4 by default).
 */
wear(parts.Root, (el) => {
  el.style.setProperty("--pad-columns", el.getAttribute("columns") ?? "4");
  return dress(el, padParts);
});
