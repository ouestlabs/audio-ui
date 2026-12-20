import {
  pianoParts,
  pianoSizes,
} from "@/registry/bases/audio-ui/elements/piano-parts";
import { dress, wear } from "@/registry/bases/audio-ui/elements/web/dress";
import { parts } from "@/registry/primitives/piano/web";

/**
 * The styled keyboard as a custom element: an `audio-ui-piano` and its keys
 * wear the React piano's classes, at its `size` (`sm`, `default` or `lg`).
 */
wear(parts.Root, (el) => {
  const size = () =>
    el.setAttribute("data-size", el.getAttribute("size") ?? "default");
  size();
  const sized = new MutationObserver(size);
  sized.observe(el, { attributeFilter: ["size"] });
  const undress = dress(el, pianoParts, pianoSizes);
  return () => {
    sized.disconnect();
    undress();
  };
});
