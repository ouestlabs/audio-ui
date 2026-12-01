import { dress } from "@/components/audio-ui/dress";
import { sequencerParts } from "@/components/audio-ui/sequencer";
import "@/components/audio-ui/sequencer/web";
import type { Sequence } from "@/models/sequence";
import { bindSequence } from "@/models/web";

/** The pattern as `audio-ui-sequencer`, bound to the sequence. Returns it, and how to take it away. */
export function mountSequenceElements(into: Element, sequence: Sequence) {
  const sequencer = document.createElement("audio-ui-sequencer");
  sequencer.setAttribute("data-size", "default");
  sequencer.setAttribute("aria-label", sequence.label);
  sequencer.setAttribute(
    "row-labels",
    JSON.stringify((sequence.spec.lanes ?? []).map((lane) => lane.label))
  );
  const frame = document.createElement("div");
  frame.className = "w-96";
  frame.append(sequencer);
  into.append(frame);
  const stop = dress(sequencer, sequencerParts);
  const unbind = bindSequence(sequencer, sequence);
  return {
    elements: { sequencer },
    remove: () => {
      unbind();
      stop();
      frame.remove();
    },
  };
}
