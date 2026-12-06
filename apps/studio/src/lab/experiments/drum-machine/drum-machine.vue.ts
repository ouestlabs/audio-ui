import { computed, createApp, defineComponent, h, shallowRef } from "vue";
import { Pad, PadItem } from "@/components/audio-ui/pad/vue";
import { ParameterField } from "@/components/audio-ui/parameter-field/vue";
import {
  BAR_ROW_CLASS,
  KIT_NAME,
  KIT_NAME_CLASS,
  type Kit,
  PAD_COLUMNS,
  PAD_KEY_CLASS,
  PAD_KEYS,
  PADS,
  PADS_AREA_CLASS,
} from "@/lab/experiments/drum-machine/drum-machine.model";
import {
  bindPadKeys,
  keyboardLayout,
  padKeyLetters,
} from "@/models/trigger/computer-keys";
import { useParameter, useTrigger } from "@/models/vue";

/** The bar in Vue, as the React one is: the kit's name and the velocity. Returns how to take it away. */
export function mountDrumMachineBarVue(
  into: Element,
  { velocity }: Pick<Kit, "velocity">
) {
  const app = createApp(
    defineComponent(() => {
      const velocityProps = useParameter(velocity);
      return () =>
        h("div", { class: BAR_ROW_CLASS }, [
          h("span", { class: KIT_NAME_CLASS }, KIT_NAME),
          h("div", { class: "w-32", "data-agent-hidden": "" }, [
            h(ParameterField, velocityProps.value.field),
          ]),
        ]);
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}

/**
 * The pads in Vue, as the React ones are: three to a row, each with the
 * letter of the computer's key that strikes it, which strike them over the
 * page. Returns how to take them away.
 */
export function mountDrumMachineVue(into: Element, { pads, velocity }: Kit) {
  const panel = document.createElement("div");
  panel.className = "flex h-full";
  into.append(panel);
  const layout = shallowRef<ReadonlyMap<string, string>>();
  keyboardLayout().then((found) => {
    layout.value = found;
  });
  const app = createApp(
    defineComponent(() => {
      const bound = useTrigger(pads);
      const letters = computed(() => padKeyLetters(PAD_KEYS, layout.value));
      return () =>
        h("div", { class: PADS_AREA_CLASS }, [
          h(Pad, { columns: PAD_COLUMNS, ...bound.value.pads }, () =>
            PADS.pads.map((pad) =>
              h(
                PadItem,
                {
                  "aria-keyshortcuts": letters.value.get(pad.id),
                  class: PAD_KEY_CLASS,
                  "data-computer-key": letters.value.get(pad.id),
                  key: pad.id,
                  value: pad.id,
                },
                () => pad.label
              )
            )
          ),
        ]);
    })
  );
  app.mount(panel);
  const stop = bindPadKeys(panel, { keys: PAD_KEYS, trigger: pads, velocity });
  return {
    remove: () => {
      stop();
      app.unmount();
      panel.remove();
    },
  };
}
