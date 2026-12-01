import { createApp, defineComponent, h } from "vue";
import { Pad, PadItem } from "@/components/audio-ui/pad/vue";
import { Piano } from "@/components/audio-ui/piano/vue";
import { DRUMS } from "@/lab/experiments/trigger/trigger.model";
import type { Trigger } from "@/models/trigger";
import { useTrigger } from "@/models/vue";

/**
 * The keys and the pads in Vue, each bound to its trigger as the React ones
 * are. Returns how to take them away.
 */
export function mountTriggerVue(into: Element, keys: Trigger, drums: Trigger) {
  const app = createApp(
    defineComponent(() => {
      const piano = useTrigger(keys);
      const pads = useTrigger(drums);
      return () =>
        h("div", { class: "flex flex-col items-center gap-8" }, [
          h("div", { class: "h-32 w-96" }, [
            h(Piano, { ...piano.value.piano }),
          ]),
          h("div", { class: "w-72" }, [
            h(Pad, { columns: 4, ...pads.value.pads }, () =>
              DRUMS.pads.map((each) =>
                h(PadItem, { key: each.id, value: each.id }, () => each.label)
              )
            ),
          ]),
        ]);
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
