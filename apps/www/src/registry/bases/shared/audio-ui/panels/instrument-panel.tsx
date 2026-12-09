import { glyphs } from "@audio-ui/icons";
import { GlyphIcon } from "@audio-ui/icons/react";
import { useMemo } from "react";
import { Toggle } from "@/components/ui/toggle";
import type { DeviceEnvelope } from "@/models/device/envelope";
import type { Parameter } from "@/models/parameter";
import { useEnvelope, useParameter, useToggle, useXY } from "@/models/react";
import type { Levels } from "@/models/signal/levels";
import { Envelope } from "@/registry/bases/shared/audio-ui/elements/envelope";
import { Fader } from "@/registry/bases/shared/audio-ui/elements/fader";
import { XYPad } from "@/registry/bases/shared/audio-ui/elements/xypad";
import {
  ChoiceControl,
  CONTROL_CLASS,
  CONTROL_LABEL_CLASS,
  NumberControl,
  shortLabel,
  VolumeControl,
} from "@/registry/bases/shared/audio-ui/panels/panel-controls";
import {
  type FilterPad,
  filterResponse,
  RESPONSE_AXES,
  RESPONSE_GRID,
  type Synth,
  sectionsOf,
} from "@/registry/lib/devices/instrument-controls";
import { Plot as PlotPrimitive } from "@/registry/primitives/plot/react";

/**
 * The filter's cutoff and resonance on a pad over its response, in place of
 * their knobs, as tall as a knob with its name and at least two knobs wide: a
 * drag is one gesture of both, the curve moves as either does, and their
 * values sit under it as a knob's do. The pad covers the part of the plot
 * above 0 dB, where the resonance's peak goes, its own surface clear (no
 * grid, no crosshair, no ring: the frame shows its focus) so the response
 * shows through whole.
 */
function FilterControl({
  cutoff,
  history,
  resonance,
}: FilterPad & Pick<Synth, "history">) {
  const { values, ...pad } = useXY(cutoff, resonance, history);
  const response = useMemo(
    () => filterResponse(Number(values.x), Number(values.y)),
    [values.x, values.y]
  );
  return (
    <div className="flex min-w-44 flex-1 flex-col gap-1">
      <div className="relative h-16 rounded-xl bg-muted/40 shadow-xs ring-1 ring-foreground/10 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
        <PlotPrimitive.Root
          {...RESPONSE_AXES}
          aria-hidden="true"
          className="pointer-events-none size-full overflow-hidden rounded-[inherit]"
          data-agent-hidden=""
        >
          <PlotPrimitive.Grid
            className="[&_[data-part=line]]:stroke-foreground/10 [&_[data-part=line][data-zero]]:stroke-foreground/30"
            {...RESPONSE_GRID}
          />
          <PlotPrimitive.Curve
            className="fill-primary/15 stroke-none"
            fillTo={RESPONSE_AXES.minY}
            fn={response}
            samples={192}
          />
          <PlotPrimitive.Curve
            className="fill-none stroke-[1.5px] stroke-primary [clip-path:inset(0_0_1px)] [stroke-linecap:round] [stroke-linejoin:round]"
            fn={response}
            samples={192}
          />
        </PlotPrimitive.Root>
        <div
          className="absolute inset-x-0 top-0 *:h-full [&_[data-slot=xypad-control]]:h-full [&_[data-slot=xypad-control]]:overflow-visible [&_[data-slot=xypad-control]]:bg-transparent! [&_[data-slot=xypad-control]]:ring-0! [&_[data-slot=xypad-crosshair]]:hidden [&_[data-slot=xypad-grid]]:hidden [&_[data-slot=xypad-thumb]]:outline-none"
          style={{
            height: `${(RESPONSE_AXES.maxY / (RESPONSE_AXES.maxY - RESPONSE_AXES.minY)) * 100}%`,
          }}
        >
          <XYPad {...pad} valueDisplay="hidden" />
        </div>
      </div>
      <div
        aria-hidden="true"
        className="flex justify-between gap-2 px-1 pt-0.5 font-medium text-[10px] text-muted-foreground tabular-nums leading-none"
      >
        <span>{`${cutoff.label} ${cutoff.display(values.x)}`}</span>
        <span>{`${resonance.label} ${resonance.display(values.y)}`}</span>
      </div>
    </div>
  );
}

/** The synth's envelope before its knobs, as tall as a knob with its name: its attack, decay, sustain and release drawn with no grid, a handle for each, a drag one gesture of its parameters, the knobs beside it showing the values as they move. */
function EnvelopeControl({
  envelope,
  history,
}: { envelope: DeviceEnvelope } & Pick<Synth, "history">) {
  const bound = useEnvelope(envelope, history);
  return (
    <Envelope
      {...bound}
      className="h-16 min-w-44 flex-1 cursor-default p-2 shadow-xs ring-1 ring-foreground/10 hover:bg-muted/40 active:ring-1 active:ring-foreground/10 [&_[data-slot=envelope-point-value]]:hidden!"
      grid={{}}
    />
  );
}

/** A toggle of the instrument on a button, its name over it: the organ's percussion. */
function ToggleControl({
  group,
  parameter,
}: {
  group: string;
  parameter: Parameter;
}) {
  const toggle = useToggle(parameter);
  return (
    <div className={CONTROL_CLASS}>
      <span
        aria-hidden="true"
        className={CONTROL_LABEL_CLASS}
        title={parameter.label}
      >
        {shortLabel(parameter.label, group)}
      </span>
      <Toggle {...toggle} className="my-2" size="sm" variant="outline">
        <GlyphIcon glyph={glyphs.power} />
      </Toggle>
    </div>
  );
}

/** A control of the instrument on a fader by its travel, its name over it, as tall as a knob with its value and narrower: the organ's drawbars, each by its footage. */
function FaderControl({
  group,
  parameter,
}: {
  group: string;
  parameter: Parameter;
}) {
  const { travel } = useParameter(parameter);
  return (
    <div className="flex min-w-8 flex-col items-center gap-1">
      <span
        aria-hidden="true"
        className={CONTROL_LABEL_CLASS}
        title={parameter.label}
      >
        {shortLabel(parameter.label, group)}
      </span>
      <Fader
        {...travel}
        className="py-2.5 data-[orientation=vertical]:h-16 [--fader-min-height:0px]"
        size="sm"
      />
    </div>
  );
}

/**
 * An instrument's panel, drawn from its description: its sections side by
 * side and flat to the container's edges, wrapping where it is narrow, a
 * hairline between them, each titled with its glyph and as wide as its share
 * of the controls; the poly synth's filter on a pad over its response and its
 * envelope drawn, the organ's drawbars on faders, a knob for each other
 * control (a choice's with a detent per option), a toggle on a button, and
 * the output's meter beside the volume, every value in the muted ink. Each
 * change is heard as it moves and is one step of the synth's history.
 */
export function InstrumentPanel({
  levels,
  synth,
}: {
  levels: Levels;
  synth: Synth;
}) {
  const sections = useMemo(() => sectionsOf(synth), [synth]);
  const { history } = synth;
  return (
    <div className="flex flex-1 flex-wrap content-stretch gap-px bg-border [--audio-readout-ink:var(--muted-foreground)] [--audio-readout:transparent] [&_[data-slot$=-value]]:shadow-none">
      {sections.map((section) => (
        <div
          aria-label={section.label}
          className="flex min-w-fit basis-0 flex-col gap-2 bg-background px-4 py-2.5"
          key={section.label}
          role="group"
          style={{ flexGrow: section.grow }}
        >
          <span
            aria-hidden="true"
            className="flex items-center gap-1 font-medium text-[10px] text-muted-foreground uppercase leading-none tracking-wider"
          >
            {section.glyph ? (
              <GlyphIcon
                className="-my-px size-3 shrink-0"
                glyph={section.glyph}
              />
            ) : null}
            {section.label}
          </span>
          <div className="my-auto flex items-start justify-around gap-2">
            {section.pad ? (
              <FilterControl {...section.pad} history={history} />
            ) : null}
            {section.envelope ? (
              <EnvelopeControl envelope={section.envelope} history={history} />
            ) : null}
            {section.faders?.map((parameter) => (
              <FaderControl
                group={section.prefix}
                key={parameter.id}
                parameter={parameter}
              />
            ))}
            {section.parameters.map((parameter) => {
              const { kind } = parameter.descriptor;
              if (kind === "choice") {
                return (
                  <ChoiceControl
                    group={section.prefix}
                    key={parameter.id}
                    parameter={parameter}
                  />
                );
              }
              if (kind === "toggle") {
                return (
                  <ToggleControl
                    group={section.prefix}
                    key={parameter.id}
                    parameter={parameter}
                  />
                );
              }
              return (
                <NumberControl
                  group={section.prefix}
                  key={parameter.id}
                  parameter={parameter}
                />
              );
            })}
            {section.volume ? (
              <VolumeControl levels={levels} volume={section.volume} />
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}
