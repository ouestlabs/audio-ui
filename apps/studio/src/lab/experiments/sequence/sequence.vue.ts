import { createApp, defineComponent, h } from "vue";
import { Sequencer } from "@/components/audio-ui/sequencer/vue";
import type { Sequence } from "@/models/sequence";
import { useSequence } from "@/models/vue";

/** The pattern as a Vue sequencer, bound to the sequence as the React one is. Returns how to take it away. */
export function mountSequenceVue(into: Element, sequence: Sequence) {
  const app = createApp(
    defineComponent(() => {
      const props = useSequence(sequence);
      return () =>
        h("div", { class: "w-96" }, [
          h(Sequencer, { ...props.value.sequencer }),
        ]);
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
