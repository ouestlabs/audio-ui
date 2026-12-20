import { dress, wear } from "@/registry/bases/audio-ui/elements/dress";
import {
  pianoParts,
  pianoSizes,
} from "@/registry/bases/audio-ui/elements/piano-parts";
import { parts } from "@/registry/primitives/piano/web";

/**
 * The styled keyboard as a custom element: an `audio-ui-piano` and its keys
 * wear the React piano's classes, at its `size` (`sm`, `default` or `lg`).
 * The keys of a piano roll wear the roll's.
 */
wear(parts.Root, (el) => {
  if (el.closest("audio-ui-piano-roll-keys")) {
    return () => undefined;
  }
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
