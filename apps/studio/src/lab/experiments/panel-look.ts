/** The look of a device's panel, shared by the benches that draw one: a control's name over its knob, its value under it, and the output's meter beside the volume's dial. */

/** A control's name under its group's title, without the group's name it starts with: "Rate" for "Vibrato rate" under Vibrato. */
export function shortLabel(label: string, group: string) {
  if (!label.startsWith(`${group} `)) {
    return label;
  }
  const rest = label.slice(group.length + 1);
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** The output's meter: from -60 dBFS to full scale, on the scale a digital peak meter has, a level 6 dB under full scale or louder warning. */
export const OUTPUT_METER = {
  max: 0,
  min: -60,
  scale: "iec",
  warnThreshold: -6,
} as const;

/** The volume's knob with its name over it, and the output's meter beside its dial: the two as one control of the panel, narrower than two. */
export const VOLUME_CLASS = "flex items-start gap-1";

/** The volume's name over its knob, as wide as they are. */
export const VOLUME_COLUMN_CLASS = "flex flex-col items-center gap-1";

/** The output's meter beside the volume's dial, from its top to the foot of its value, its peak in the ink the panel takes from its values. */
export const METER_CLASS =
  "mt-5 data-[orientation=vertical]:h-16 [--audio-readout:var(--foreground)]";

/** A control of the panel: its name over it, at least as wide as a knob's room. */
export const CONTROL_CLASS = "flex min-w-16 flex-col items-center gap-1";

/** A control's name, cut short past 7rem. */
export const CONTROL_LABEL_CLASS =
  "max-w-28 truncate text-muted-foreground text-xs";

/** A knob of the panel: room under it for its value, and no more; a choice's ticks short, close to its dial, so it takes no more room than the others and lines up with them. */
export const KNOB_CLASS =
  "data-readout:mb-5 data-[marks=ticks]:mx-0 data-[marks=ticks]:mt-0 [&_[data-slot=knob-mark-tick]]:-top-1.5 [&_[data-slot=knob-mark-tick]]:h-1";
