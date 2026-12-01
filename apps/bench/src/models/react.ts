import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  numberScaleOf,
  type Parameter,
  valueAtPosition,
} from "@/models/parameter";

/**
 * A parameter in a React view: its value, and the props that bind a Knob, a
 * Fader (`travel`) or a ParameterField (`field`) to it. Every view of one
 * parameter shows the same value, a drag is one gesture of the model, its
 * guard's refusal cancels the view's change, and the views stay out of the
 * page agent's sight (`data-agent-hidden`): the agent reaches the parameter
 * itself, through `createModelAgent`, shown or not.
 */
export function useParameter(parameter: Parameter) {
  const value = useSyncExternalStore(
    parameter.subscribe,
    parameter.get,
    parameter.get
  );
  const onValueChange = useCallback(
    (
      next: number,
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      parameter.begin(origin);
      if (!parameter.set(next, origin).ok) {
        details.cancel();
      }
    },
    [parameter]
  );
  const onPositionChange = useCallback(
    (
      position: number,
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      parameter.begin(origin);
      if (!parameter.setPosition(position, origin).ok) {
        details.cancel();
      }
    },
    [parameter]
  );
  const onValueCommitted = useCallback(() => parameter.end(), [parameter]);

  return useMemo(() => {
    const { descriptor } = parameter;
    if (descriptor.kind === "toggle" || descriptor.kind === "choice") {
      throw new Error(
        `${parameter.label} is a ${descriptor.kind}: bind it to a Switch or a Select.`
      );
    }
    const number = value as number;
    const named = {
      "aria-label": parameter.label,
      "data-agent-hidden": "",
      onValueCommitted,
    };
    return {
      /** For a control that takes a scale, like a Knob: the value in its unit. */
      control: {
        ...named,
        formatValue: (shown: number) => parameter.display(shown),
        max: descriptor.max,
        min: descriptor.min,
        onValueChange,
        scale: numberScaleOf(descriptor),
        step: descriptor.step,
        value: number,
      },
      /** For a ParameterField: the number, in the parameter's language, with its unit. */
      field: {
        label: parameter.label,
        locale: parameter.locale,
        max: descriptor.max,
        min: descriptor.min,
        onValueChange,
        onValueCommitted,
        step: descriptor.step,
        unit: descriptor.unit,
        value: number,
      },
      /**
       * For a control with no scale of its own, like a Fader: the place along
       * the travel, from 0 to 1, as a plugin host drives a parameter, with
       * the value in its unit as the text it shows and says.
       */
      travel: {
        ...named,
        formatValue: (position: number) =>
          parameter.display(valueAtPosition(descriptor, position)),
        max: 1,
        min: 0,
        onValueChange: onPositionChange,
        step: 0.001,
        value: parameter.position(),
      },
      value,
    };
  }, [onPositionChange, onValueChange, onValueCommitted, parameter, value]);
}
