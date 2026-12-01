import { dress } from "@/components/audio-ui/dress";
import { envelopeParts, envelopeSizes } from "@/components/audio-ui/envelope";
import "@/components/audio-ui/envelope/web";
import type { Sequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

/** The automation as `audio-ui-envelope`, bound to the sequence. Returns it, and how to take it away. */
export function mountAutomationElements(into: Element, sequence: Sequence) {
  const envelope = document.createElement("audio-ui-envelope");
  envelope.setAttribute("data-size", "default");
  envelope.setAttribute("aria-label", sequence.label);
  into.append(envelope);
  const stop = dress(envelope, envelopeParts, envelopeSizes);
  const unbind = bindSequence(envelope, sequence);
  return {
    elements: { envelope },
    remove: () => {
      unbind();
      stop();
      envelope.remove();
    },
  };
}
