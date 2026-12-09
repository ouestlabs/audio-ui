import type { ComponentProps } from "react";
import type { Parameter } from "@/models/parameter";
import { useChoice, useParameter } from "@/models/react";
import type { Levels } from "@/models/signal/levels";
import { Knob } from "@/registry/bases/shared/audio-ui/elements/knob";
import { Meter } from "@/registry/bases/shared/audio-ui/elements/meter";

/** A control's name under its group's title, without the group's name it starts with: "Rate" for "Vibrato rate" under Vibrato. */
export function shortLabel(label: string, group: string) {
  if (!label.startsWith(`${group} `)) {
    return label;
  }
  const rest = label.slice(group.length + 1);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** A control of a panel: its name over it, at least as wide as a knob's room. */
export const CONTROL_CLASS = "flex min-w-16 flex-col items-center gap-1";

/** A control's name, cut short past 7rem. */
export const CONTROL_LABEL_CLASS =
  "max-w-28 truncate text-muted-foreground text-xs";

/**
 * A control of a device's panel: its name over its knob, its value under it.
 * The knob keeps room under it for its value and no more; a choice's ticks
 * are short and close to its dial, so it takes no more room than the others
 * and lines up with them.
 */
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
        className="data-readout:mb-5 data-[marks=ticks]:mx-0 data-[marks=ticks]:mt-0 [&_[data-slot=knob-mark-tick]]:-top-1.5 [&_[data-slot=knob-mark-tick]]:h-1"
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

/**
 * The volume on a knob with the output's meter beside its dial, the two as
 * one control, narrower than two: each channel's level and peak drawn from
 * the levels' source, never a render, from -60 dBFS to full scale on a
 * digital peak meter's scale, a level 6 dB under full scale or louder
 * warning. The meter runs from the dial's top to the foot of its value.
 */
export function VolumeControl({
  levels,
  volume,
}: {
  levels: Levels;
  volume: Parameter;
}) {
  const { control } = useParameter(volume);
  return (
    <div className="flex items-start gap-1">
      <Column
        className="flex flex-col items-center gap-1"
        knob={control}
        label={volume.label}
        parameter={volume}
      />
      <Meter
        aria-label={levels.label}
        className="mt-5 data-[orientation=vertical]:h-16 [--audio-readout:var(--foreground)]"
        data-agent-hidden=""
        max={0}
        min={-60}
        scale="iec"
        size="sm"
        source={levels.source}
        warnThreshold={-6}
      />
    </div>
  );
}
