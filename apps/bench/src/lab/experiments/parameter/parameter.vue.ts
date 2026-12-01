import { createApp, defineComponent, h, onBeforeUnmount, ref } from "vue";
import { Knob } from "@/components/audio-ui/knob/vue";
import type { Parameter } from "@/models/parameter";
import { numberScaleOf } from "@/models/parameter";

/**
 * The cutoff as a Vue knob, bound to the parameter as the React one is: it
 * shows the parameter's value whoever changes it, a turn is one gesture of
 * the parameter, and the parameter's guard refuses it. Returns how to take it
 * away.
 */
export function mountParameterVue(into: Element, parameter: Parameter) {
  const { descriptor } = parameter;
  if (descriptor.kind === "toggle" || descriptor.kind === "choice") {
    throw new Error(`${parameter.label} is a ${descriptor.kind}: not a knob.`);
  }
  const app = createApp(
    defineComponent(() => {
      const value = ref(parameter.get() as number);
      const stop = parameter.subscribe(() => {
        value.value = parameter.get() as number;
      });
      onBeforeUnmount(stop);
      return () =>
        h(Knob, {
          "aria-label": parameter.label,
          "data-agent-hidden": "",
          formatValue: (shown: number) => parameter.display(shown),
          max: descriptor.max,
          min: descriptor.min,
          onValueChange: (
            next: number,
            details: { cancel: () => void; reason: string; source?: string }
          ) => {
            const origin = { reason: details.reason, source: details.source };
            parameter.begin(origin);
            if (!parameter.set(next, origin).ok) {
              details.cancel();
            }
          },
          onValueCommit: () => parameter.end(),
          scale: numberScaleOf(descriptor),
          size: "lg",
          step: descriptor.step,
          value: value.value,
          valueLabel: "always",
        });
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
