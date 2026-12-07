import { onScopeDispose, shallowRef } from "vue";
import type { DeviceEnvelope } from "@/models/device/envelope";
import { dragStep, viewStep } from "@/models/gesture";
import type { ModelHistory } from "@/models/history";
import {
  detentOf,
  marksOf,
  numberScaleOf,
  type Parameter,
  positionOf,
  travelStepOf,
  typedNumber,
  typedPosition,
  valueAtPosition,
} from "@/models/parameter";
import {
  describePoint,
  type EnvelopePoint,
  envelopeEdits,
  envelopeOf,
  type RollNote,
  rollChange,
  rollNotesOf,
  type Sequence,
  stepChange,
  stepGridOf,
} from "@/models/sequence";
import type { Trigger } from "@/models/trigger";

type Details = { cancel: () => void; reason: string; source?: string };

/** What a change reports to a model: who made it and why. */
const originOf = (details: { reason: string; source?: string }) => ({
  reason: details.reason,
  source: details.source,
});

/**
 * A parameter in a Vue view, as `useParameter` in React: the props that bind a
 * Knob (`control`, the value in its unit), a Fader (`travel`, the place along
 * it from 0 to 1, as a host drives a parameter) or a ParameterField (`field`)
 * to it, as a reference that follows the parameter whoever changes it. A drag,
 * a key held or a run of the wheel is one gesture of the parameter, a drag
 * given up puts the value back, and its guard's refusal cancels the change.
 */
export function useParameter(parameter: Parameter) {
  const { descriptor } = parameter;
  if (descriptor.kind === "toggle" || descriptor.kind === "choice") {
    throw new Error(
      `${parameter.label} is a ${descriptor.kind}: not a knob, a fader or a field.`
    );
  }
  const change = (details: Details, set: () => { ok: boolean }) => {
    if (!viewStep(parameter, originOf(details), set)) {
      details.cancel();
    }
  };
  const onValueChange = (next: number, details: Details) =>
    change(details, () => parameter.set(next, originOf(details)));
  const onValueCommit = () => parameter.end();
  const named = {
    "aria-label": parameter.label,
    "data-agent-hidden": "",
    onValueCommit,
  };
  const build = () => {
    const value = parameter.get() as number;
    return {
      control: {
        ...named,
        defaultValue: descriptor.default,
        formatValue: (shown: number) => parameter.display(shown),
        max: descriptor.max,
        min: descriptor.min,
        onValueChange,
        parse: (text: string) => typedNumber(parameter, text),
        scale: numberScaleOf(descriptor),
        step: descriptor.step,
        value,
      },
      field: {
        defaultValue: descriptor.default,
        label: parameter.label,
        locale: parameter.locale,
        max: descriptor.max,
        min: descriptor.min,
        // The field's details are typed as ui-sdk's number input reports them.
        onValueChange: (next: number, details: unknown) =>
          onValueChange(next, details as Details),
        onValueCommit,
        parse: (text: string) => typedNumber(parameter, text),
        step: descriptor.step,
        unit: descriptor.unit,
        value,
      },
      travel: {
        ...named,
        defaultValue: positionOf(descriptor, descriptor.default),
        formatValue: (at: number) =>
          parameter.display(valueAtPosition(descriptor, at)),
        max: 1,
        min: 0,
        onValueChange: (at: number, details: Details) =>
          change(details, () => parameter.setPosition(at, originOf(details))),
        parse: (text: string) => typedPosition(parameter, text),
        step: travelStepOf(descriptor),
        value: parameter.position(),
      },
    };
  };
  const props = shallowRef(build());
  const stop = parameter.subscribe(() => {
    props.value = build();
  });
  onScopeDispose(stop);
  return props;
}

/**
 * A sequence in a Vue view: the props that bind a Sequencer, a PianoRoll or an
 * Envelope to it, as a reference that follows the sequence whoever changes it.
 * An edit on a view is one batch of the sequence's, the guard's refusal
 * cancels it, and what the agent changes shows.
 */
export function useSequence(sequence: Sequence) {
  const { kind, length, range, step } = sequence.spec;
  const build = () => {
    const grid = stepGridOf(sequence);
    return {
      envelope:
        kind === "points"
          ? {
              "aria-label": sequence.label,
              formatValue: (point: EnvelopePoint) =>
                describePoint(sequence, point),
              onValueChange: (points: EnvelopePoint[], details: Details) => {
                if (
                  !sequence.edit(
                    envelopeEdits(sequence, points),
                    originOf(details)
                  ).ok
                ) {
                  details.cancel();
                }
              },
              snap: { x: step / length, y: 0 },
              value: envelopeOf(sequence),
            }
          : undefined,
      pianoRoll:
        kind === "notes"
          ? {
              duration: sequence.length(),
              maxPitch: range?.max,
              // The shortest note an edit makes: the notes' step, whatever the grid shows.
              minLength: step,
              minPitch: range?.min,
              onSelectionChange: (
                ids: readonly (number | string)[],
                details: { reason: string; source?: string }
              ) => {
                sequence.select(ids.map(String), originOf(details));
              },
              onValueChange: (notes: RollNote[], details: Details) => {
                if (!rollChange(sequence, notes, originOf(details)).ok) {
                  details.cancel();
                }
              },
              onValueCommit: sequence.end,
              selection: sequence.selection(),
              snapStep: step,
              value: rollNotesOf(sequence),
            }
          : undefined,
      sequencer:
        kind === "steps"
          ? {
              "aria-label": sequence.label,
              "data-agent-hidden": "",
              // A stroke's commit ends the gesture its changes began: one step of undo.
              onValueChange: (pattern: boolean[][], details: Details) => {
                if (
                  !stepChange(sequence, pattern, undefined, originOf(details))
                    .ok
                ) {
                  details.cancel();
                }
              },
              onValueCommit: sequence.end,
              onVelocityChange: (velocities: number[][], details: Details) => {
                const { pattern } = stepGridOf(sequence);
                if (
                  !stepChange(sequence, pattern, velocities, originOf(details))
                    .ok
                ) {
                  details.cancel();
                }
              },
              onVelocityCommitted: sequence.end,
              rowLabels: grid.rows,
              value: grid.pattern,
              velocities: grid.velocities,
            }
          : undefined,
    };
  };
  const props = shallowRef(build());
  const stop = sequence.subscribe(() => {
    props.value = build();
  });
  onScopeDispose(stop);
  return props;
}

/**
 * A trigger in a Vue view: the props of a Piano or a Pad grid, with what is
 * held lit. A press strikes with its source, and the guard's refusal cancels
 * it.
 */
export function useTrigger(trigger: Trigger) {
  const build = () => {
    const held = trigger.held();
    const { spec } = trigger;
    const named = { "aria-label": trigger.label, "data-agent-hidden": "" };
    const targets = held.map((each) => each.target);
    const on = (
      target: number | string,
      details: Details & { velocity: number }
    ) => {
      if (!trigger.press(target, details.velocity, originOf(details)).ok) {
        details.cancel();
      }
    };
    const off = (target: number | string, details: { reason: string }) => {
      trigger.release(target, { reason: details.reason });
    };
    return {
      pads:
        spec.kind === "pads"
          ? {
              ...named,
              activePads: targets as string[],
              onPadOff: off,
              onPadOn: on,
            }
          : undefined,
      piano:
        spec.kind === "notes"
          ? {
              ...named,
              activeNotes: targets as number[],
              maxPitch: spec.max,
              minPitch: spec.min,
              onNoteOff: off,
              onNoteOn: on,
              pitches: spec.pitches,
            }
          : undefined,
    };
  };
  const props = shallowRef(build());
  const stop = trigger.subscribe(() => {
    props.value = build();
  });
  onScopeDispose(stop);
  return props;
}

/**
 * A toggle parameter in a Vue view, as `useToggle` in React: the props of
 * ui-sdk's Toggle, pressed while the parameter is on, as a reference that
 * follows it whoever changes it. A press sets it with its source, and the
 * guard's refusal cancels the press.
 */
export function useToggle(parameter: Parameter) {
  const build = () => ({
    "aria-label": parameter.label,
    "data-agent-hidden": "",
    onPressedChange: (pressed: boolean, details: Details) => {
      if (!parameter.set(pressed, originOf(details)).ok) {
        details.cancel();
      }
    },
    pressed: parameter.get() === true,
  });
  const props = shallowRef(build());
  const stop = parameter.subscribe(() => {
    props.value = build();
  });
  onScopeDispose(stop);
  return props;
}

/**
 * A parameter that is one of a few, in a Vue view, as `useChoice` in React:
 * the props that bind a Knob by its place (`knob`), a detent per option and a
 * tick at each, the option's name as its text, or a SegmentedControl
 * (`segmented`), an item per option, each as a reference that follows the
 * parameter whoever changes it, and the options. A drag or a key held is one
 * gesture, a press one change, and the guard's refusal cancels the control's
 * change.
 */
export function useChoice(parameter: Parameter) {
  const { descriptor } = parameter;
  if (descriptor.kind !== "choice") {
    throw new Error(
      `${parameter.label} is no choice: bind it with useParameter or useToggle.`
    );
  }
  const build = () => ({
    "aria-label": parameter.label,
    "data-agent-hidden": "",
    defaultValue: positionOf(descriptor, descriptor.default),
    formatValue: (at: number) =>
      parameter.display(valueAtPosition(descriptor, at)),
    marks: marksOf(descriptor),
    max: 1,
    min: 0,
    onValueChange: (at: number, details: Details) => {
      if (
        !viewStep(parameter, originOf(details), () =>
          parameter.setPosition(at, originOf(details))
        )
      ) {
        details.cancel();
      }
    },
    onValueCommit: () => parameter.end(),
    parse: (text: string) => typedPosition(parameter, text),
    step: detentOf(descriptor),
    value: parameter.position(),
  });
  const segment = () => ({
    "aria-label": parameter.label,
    "data-agent-hidden": "",
    onValueChange: (option: string | null, details: Details) => {
      if (option === null || !parameter.set(option, originOf(details)).ok) {
        details.cancel();
      }
    },
    value: String(parameter.get()),
  });
  const knob = shallowRef(build());
  const segmented = shallowRef(segment());
  const stop = parameter.subscribe(() => {
    knob.value = build();
    segmented.value = segment();
  });
  onScopeDispose(stop);
  return { knob, options: descriptor.options, segmented };
}

/**
 * Two parameters on one plane in a Vue view, as `useXY` in React: the props
 * that bind an XYPad to them, `x` across and `y` up, as a reference that
 * follows both whoever changes them. The pad moves each along its own travel,
 * on its own scale and by its own step; a drag is one gesture of both, and one
 * step of the `history` that tracks them; either guard's refusal cancels the
 * point; each axis reads in its parameter's unit.
 */
export function useXY(
  x: Parameter,
  y: Parameter,
  history?: Pick<ModelHistory, "batch">
) {
  const read = (parameter: Parameter, at: number) =>
    parameter.display(valueAtPosition(parameter.descriptor, at));
  const onValueChange = (point: { x: number; y: number }, details: Details) => {
    const origin = originOf(details);
    // Either refused, the point is: a gesture this step opened is closed, both axes put back.
    const moved = dragStep([x, y], origin, () => {
      const movedX = x.setPosition(point.x, origin);
      const movedY = y.setPosition(point.y, origin);
      return { ok: movedX.ok && movedY.ok };
    });
    if (!moved.ok) {
      details.cancel();
    }
  };
  const onValueCommit = () => {
    // Each commits its own part, the two one step of undo.
    const end = () => {
      x.end();
      y.end();
    };
    if (history) {
      history.batch(end);
    } else {
      end();
    }
  };
  const build = () => ({
    "aria-label": `${x.label} and ${y.label}`,
    "data-agent-hidden": "",
    formatValue: (at: { x: number; y: number }) =>
      `${read(x, at.x)} · ${read(y, at.y)}`,
    getAriaValueText: (at: { x: number; y: number }) =>
      `${read(x, at.x)}, ${read(y, at.y)}`,
    maxX: 1,
    maxY: 1,
    minX: 0,
    minY: 0,
    onValueChange,
    onValueCommit,
    stepX: travelStepOf(x.descriptor),
    stepY: travelStepOf(y.descriptor),
    value: { x: x.position(), y: y.position() },
  });
  const pad = shallowRef(build());
  const show = () => {
    pad.value = build();
  };
  const stops = [x.subscribe(show), y.subscribe(show)];
  onScopeDispose(() => {
    for (const stop of stops) {
      stop();
    }
  });
  return pad;
}

/**
 * A device's envelope in a Vue view, as `useEnvelope` in React: the props that
 * bind an Envelope to its four parameters, as a reference that follows them
 * whoever changes them. A point dragged, or moved by a key, sets its
 * parameters on their steps as one gesture, and one step of the `history`
 * that tracks them; a guard's refusal cancels it.
 */
export function useEnvelope(
  envelope: DeviceEnvelope,
  history?: Pick<ModelHistory, "batch">
) {
  const onValueChange = (
    points: { x: number; y: number }[],
    details: Details & { index?: number }
  ) => {
    if (!envelope.change(points, details)) {
      details.cancel();
    }
  };
  const onValueCommit = () => envelope.end(history);
  const build = () => {
    const value = envelope.points();
    return {
      "aria-label": envelope.name,
      curves: false,
      "data-agent-hidden": "",
      formatValue: (_point: { x: number; y: number }, index: number) =>
        envelope.describe(index),
      getPointLabel: envelope.label,
      maxPoints: value.length,
      minPoints: value.length,
      movePoint: envelope.move,
      onValueChange,
      onValueCommit,
      value,
    };
  };
  const bound = shallowRef(build());
  onScopeDispose(
    envelope.subscribe(() => {
      bound.value = build();
    })
  );
  return bound;
}
