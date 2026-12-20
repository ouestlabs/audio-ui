import { dress, wear } from "@/components/audio-ui/dress";
import { pianoParts, pianoSizes } from "@/components/audio-ui/piano-parts";
import { parts } from "@/components/audio-ui/piano/web";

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
