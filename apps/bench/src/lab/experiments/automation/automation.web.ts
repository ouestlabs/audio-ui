import "@/components/audio-ui/envelope/web";
import type { Sequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

/** The automation as `audio-ui-envelope`, bound to the sequence. Returns it, and how to take it away. */
export function mountAutomationElements(into: Element, sequence: Sequence) {
  // An envelope written with no parts draws the React envelope's own.
  const envelope = document.createElement("audio-ui-envelope");
  envelope.setAttribute("aria-label", sequence.label);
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
