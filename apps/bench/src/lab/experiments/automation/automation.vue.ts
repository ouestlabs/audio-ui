import { createApp, defineComponent, h, ref } from "vue";
import { Envelope } from "@/components/audio-ui/envelope/vue";
import type { Sequence } from "@/models/sequence";
import { useSequence } from "@/models/vue";

/**
 * The automation as a Vue envelope, bound to the sequence as the React one is,
 * on the grid of the plot its graduations line up with. Returns how to take it
 * away, and how to give it another grid.
 */
export function mountAutomationVue(
  into: Element,
  sequence: Sequence,
  grid: Record<string, string>
) {
  const current = ref(grid);
  const app = createApp(
    defineComponent(() => {
      const props = useSequence(sequence);
      return () =>
        h(Envelope, {
          ...props.value.envelope,
          class:
            "h-full rounded-none has-focus-visible:ring-inset active:ring-0",
          grid: current.value,
        });
    })
  );
  app.mount(into);
  return {
    remove: () => app.unmount(),
    setGrid: (next: Record<string, string>) => {
      current.value = next;
    },
  };
}
