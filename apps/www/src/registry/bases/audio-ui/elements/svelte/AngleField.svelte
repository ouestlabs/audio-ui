<script lang="ts">
import type { ComponentProps } from "svelte";
import { Knob } from "@/registry/primitives/knob/svelte/index";

/** Writes an angle in whole degrees: `90°`. */
const DEGREES: Intl.NumberFormatOptions = {
  maximumFractionDigits: 0,
  style: "unit",
  unit: "degree",
  unitDisplay: "narrow",
};

/** Reads a typed angle, with its unit or without: `90`, `90°`, `-45`. */
const readAngle = (text: string) => Number.parseFloat(text.replace(",", "."));

let {
  label,
  size = "default",
  ...rest
}: Omit<ComponentProps<typeof Knob.Root>, "children"> & {
  /** Names the field, shown at its start: the dial's accessible name too. */
  label: string;
  /** "sm" for a dense panel. */
  size?: "default" | "sm";
} = $props();
</script>

<div data-size={size} data-slot="angle-field">
  <Knob.Root
    defaultValue={0}
    editable
    format={DEGREES}
    max={360}
    min={0}
    parse={readAngle}
    wrap
    {...rest}
  >
    <span aria-hidden="true" data-slot="angle-field-label">{label}</span>
    <div data-slot="angle-field-control">
      <Knob.Control>
        <Knob.Indicator strokeWidth={5} />
        <Knob.Thumb aria-label={label} />
      </Knob.Control>
      <Knob.Value aria-label={label} />
    </div>
  </Knob.Root>
</div>
