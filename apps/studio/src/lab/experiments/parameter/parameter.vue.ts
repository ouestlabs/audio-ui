import { createApp, defineComponent, h, onBeforeUnmount, ref } from "vue";
import { Fader } from "@/components/audio-ui/fader/vue";
import { Knob } from "@/components/audio-ui/knob/vue";
import { ParameterField } from "@/components/audio-ui/parameter-field/vue";
import { dragStep } from "@/models/gesture";
import type { Parameter } from "@/models/parameter";
import { numberScaleOf, valueAtPosition } from "@/models/parameter";

type Details = { cancel: () => void; reason: string; source?: string };

/**
 * The cutoff as a Vue knob and fader, bound to the parameter as the React ones
 * are: they show the parameter's value whoever changes it, a turn or a drag is
 * one gesture of the parameter, and the parameter's guard refuses it. Returns
 * how to take them away.
 */
export function mountParameterVue(into: Element, parameter: Parameter) {
  const { descriptor } = parameter;
  if (descriptor.kind === "toggle" || descriptor.kind === "choice") {
    throw new Error(`${parameter.label} is a ${descriptor.kind}: not a knob.`);
  }
  const app = createApp(
    defineComponent(() => {
      const value = ref(parameter.get() as number);
      const position = ref(parameter.position());
      const stop = parameter.subscribe(() => {
        value.value = parameter.get() as number;
        position.value = parameter.position();
      });
      onBeforeUnmount(stop);
      const named = {
        "aria-label": parameter.label,
        "data-agent-hidden": "",
        onValueCommit: () => parameter.end(),
      };
      const origin = (details: Details) => ({
        reason: details.reason,
        source: details.source,
      });
      return () =>
        h("div", { class: "flex items-end gap-10" }, [
          h(Knob, {
            ...named,
            formatValue: (shown: number) => parameter.display(shown),
            max: descriptor.max,
            min: descriptor.min,
            onValueChange: (next: number, details: Details) => {
              const told = origin(details);
              if (
                !dragStep(parameter, told, () => parameter.set(next, told)).ok
              ) {
                details.cancel();
              }
            },
            scale: numberScaleOf(descriptor),
            size: "lg",
            step: descriptor.step,
            value: value.value,
            valueLabel: "always",
          }),
          h("div", { class: "h-44" }, [
            h(Fader, {
              ...named,
              formatValue: (at: number) =>
                parameter.display(valueAtPosition(descriptor, at)),
              max: 1,
              min: 0,
              onValueChange: (at: number, details: Details) => {
                const told = origin(details);
                const moved = dragStep(parameter, told, () =>
                  parameter.setPosition(at, told)
                );
                if (!moved.ok) {
                  details.cancel();
                }
              },
              step: 0.001,
              value: position.value,
            }),
          ]),
          h("div", { class: "w-36", "data-agent-hidden": "" }, [
            h(ParameterField, {
              label: parameter.label,
              locale: parameter.locale,
              max: descriptor.max,
              min: descriptor.min,
              onValueChange: (next: number, details: unknown) => {
                const made = details as Details;
                const told = origin(made);
                if (
                  !dragStep(parameter, told, () => parameter.set(next, told)).ok
                ) {
                  made.cancel();
                }
              },
              onValueCommit: () => parameter.end(),
              step: descriptor.step,
              unit: descriptor.unit,
              value: value.value,
            }),
          ]),
        ]);
    })
  );
  app.mount(into);
  return { remove: () => app.unmount() };
}
