import "@/components/audio-ui/sequencer/web";
import type { Sequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

/** The pattern as `audio-ui-sequencer`, bound to the sequence. Returns it, and how to take it away. */
export function mountSequenceElements(into: Element, sequence: Sequence) {
  const sequencer = document.createElement("audio-ui-sequencer");
  sequencer.className = "block w-96";
  sequencer.setAttribute("aria-label", sequence.label);
  into.append(sequencer);
  const unbind = bindSequence(sequencer, sequence);
  return {
    elements: { sequencer },
    remove: () => {
      unbind();
      sequencer.remove();
    },
  };
}
