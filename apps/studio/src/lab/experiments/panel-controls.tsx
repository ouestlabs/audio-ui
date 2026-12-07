import type { ComponentProps } from "react";
import { Knob } from "@/components/audio-ui/knob/react";
import { Meter } from "@/components/audio-ui/meter/react";
import type { Parameter } from "@/models/parameter";
import { useChoice, useParameter } from "@/models/react";
import type { Levels } from "@/models/signal/levels";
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

/** A control of a device's panel: its name over its knob, its value under it. */
function Column({
  className = CONTROL_CLASS,
  knob,
  label,
  parameter,
}: {
  className?: string;
  knob: ComponentProps<typeof Knob>;
  label: string;
  parameter: Parameter;
}) {
  return (
    <div className={className}>
      <span
        aria-hidden="true"
        className={CONTROL_LABEL_CLASS}
        title={parameter.label}
      >
        {label}
      </span>
      <Knob
        {...knob}
        className={KNOB_CLASS}
        editableValue
        size="sm"
        valueLabel="always"
      />
    </div>
  );
}

/** A number of a device on a knob, by its value on its scale, named without what starts every name of its `group`. */
export function NumberControl({
  group = "",
  parameter,
}: {
  group?: string;
  parameter: Parameter;
}) {
  const { control } = useParameter(parameter);
  return (
    <Column
      knob={control}
      label={shortLabel(parameter.label, group)}
      parameter={parameter}
    />
  );
}

/** A choice of a device on a knob, a detent per option and a tick at each: the poly synth's chorus, the organ's rotary, a drum's voice. */
export function ChoiceControl({
  group = "",
  parameter,
}: {
  group?: string;
  parameter: Parameter;
}) {
  const { knob } = useChoice(parameter);
  return (
    <Column
      knob={knob}
      label={shortLabel(parameter.label, group)}
      parameter={parameter}
    />
  );
}

/** The volume on a knob with the output's meter beside its dial, as in Vue (`panel-controls.vue`) and on the web (`panel-controls.web`): each channel's level and peak drawn from the levels' source, never a render, the clip lit. */
export function VolumeControl({
  levels,
  volume,
}: {
  levels: Levels;
  volume: Parameter;
}) {
  const { control } = useParameter(volume);
  return (
    <div className={VOLUME_CLASS}>
      <Column
        className={VOLUME_COLUMN_CLASS}
        knob={control}
        label={volume.label}
        parameter={volume}
      />
      <Meter
        {...OUTPUT_METER}
        aria-label={levels.label}
        className={METER_CLASS}
        data-agent-hidden=""
        size="sm"
        source={levels.source}
      />
    </div>
  );
}
