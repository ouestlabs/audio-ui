import { defineComponent, h } from "vue";
import Knob from "@/components/audio-ui/knob/Knob.vue";
import Meter from "@/components/audio-ui/meter/Meter.vue";
import type { Parameter } from "@/lib/models/parameter";
import type { Levels } from "@/lib/models/signal/levels";
import { useChoice, useParameter } from "@/lib/models/vue";
import {
  CONTROL_CLASS,
  CONTROL_LABEL_CLASS,
  KNOB_CLASS,
  METER_CLASS,
  OUTPUT_METER,
  shortLabel,
  VOLUME_CLASS,
  VOLUME_COLUMN_CLASS,
} from "./panel-look";

/** A control of a device's panel, as in React: its name over its knob, its value under it. */
const column = (
  parameter: Parameter,
  label: string,
  knob: object,
  className = CONTROL_CLASS
) =>
  h("div", { class: className }, [
    h(
      "span",
      {
        "aria-hidden": "true",
        class: CONTROL_LABEL_CLASS,
        title: parameter.label,
      },
      label
    ),
    h(Knob, {
      ...knob,
      class: KNOB_CLASS,
      editableValue: true,
      size: "sm",
      valueLabel: "always",
    }),
  ]);

/** A number of a device on a knob, by its value on its scale, named without what starts every name of its `group`. */
export const NumberControl = defineComponent(
  (props: { group?: string; parameter: Parameter }) => {
    const bound = useParameter(props.parameter);
    return () =>
      column(
        props.parameter,
        shortLabel(props.parameter.label, props.group ?? ""),
        bound.value.control
      );
  },
  { name: "NumberControl", props: ["group", "parameter"] }
);

/** A choice of a device on a knob, a detent and a tick per option: the poly synth's chorus, the organ's rotary, a drum's voice. */
export const ChoiceControl = defineComponent(
  (props: { group?: string; parameter: Parameter }) => {
    const { knob } = useChoice(props.parameter);
    return () =>
      column(
        props.parameter,
        shortLabel(props.parameter.label, props.group ?? ""),
        knob.value
      );
  },
  { name: "ChoiceControl", props: ["group", "parameter"] }
);

/** The volume on a knob with the output's meter beside its dial, as in React: each channel's level and peak drawn from the levels' source, never a render, the clip lit. */
export const VolumeControl = defineComponent(
  (props: { levels: Levels; volume: Parameter }) => {
    const bound = useParameter(props.volume);
    return () =>
      h("div", { class: VOLUME_CLASS }, [
        column(
          props.volume,
          props.volume.label,
          bound.value.control,
          VOLUME_COLUMN_CLASS
        ),
        h(Meter, {
          ...OUTPUT_METER,
          "aria-label": props.levels.label,
          class: METER_CLASS,
          "data-agent-hidden": "",
          size: "sm",
          source: props.levels.source,
        }),
      ]);
  },
  { name: "VolumeControl", props: ["levels", "volume"] }
);
