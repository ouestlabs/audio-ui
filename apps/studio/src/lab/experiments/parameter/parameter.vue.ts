import { createApp, defineComponent, h } from "vue";
import { Fader } from "@/components/audio-ui/fader/vue";
import { Knob } from "@/components/audio-ui/knob/vue";
import { ParameterField } from "@/components/audio-ui/parameter-field/vue";
import type { Parameter } from "@/models/parameter";
import { useParameter } from "@/models/vue";

/**
 * The cutoff as a Vue knob, fader and field, bound to the parameter as the
 * React ones are (`useParameter`). Returns how to take them away.
 */
export function mountParameterVue(into: Element, parameter: Parameter) {
  const app = createApp(
    defineComponent(() => {
      const bound = useParameter(parameter);
      return () =>
        h("div", { class: "flex items-end gap-10" }, [
          h(Knob, {
            ...bound.value.control,
            editableValue: true,
            size: "lg",
            valueLabel: "always",
          }),
          h("div", { class: "h-44" }, [
            h(Fader, { ...bound.value.travel, editableValue: true }),
          ]),
          h("div", { class: "w-36", "data-agent-hidden": "" }, [
            h(ParameterField, bound.value.field),
          ]),
        ]);
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
