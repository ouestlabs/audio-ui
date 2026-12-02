import "@/components/audio-ui/envelope/web";
import type { Sequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

/** The automation as `audio-ui-envelope`, bound to the sequence. Returns it, and how to take it away. */
export function mountAutomationElements(
  into: Element,
  sequence: Sequence,
  grid: Partial<CSSStyleDeclaration>
) {
  // An envelope written with no parts draws the React envelope's own.
  const envelope = document.createElement("audio-ui-envelope");
  envelope.setAttribute("aria-label", sequence.label);
  envelope.className =
    "h-full rounded-none has-focus-visible:ring-inset active:ring-0";
  // The grid of the plot that the graduations beside it line up with, set before it connects.
  Object.assign(envelope.style, grid);
  into.append(envelope);
  const unbind = bindSequence(envelope, sequence);
  return {
    elements: { envelope },
    remove: () => {
      unbind();
      envelope.remove();
    },
  };
}
