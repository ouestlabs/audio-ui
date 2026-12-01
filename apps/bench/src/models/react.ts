import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  numberScaleOf,
  type Parameter,
  valueAtPosition,
} from "@/models/parameter";
import {
  type EnvelopePoint,
  envelopeEdits,
  envelopeOf,
  type RollNote,
  rollEdits,
  rollNotesOf,
  type Sequence,
  stepEdits,
  stepGridOf,
} from "@/models/sequence";
import type { Transport } from "@/models/transport";
import type { Trigger } from "@/models/trigger";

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

/** What a key or pad strike hands its callback, as the Piano and the Pad report it. */
interface StrikeDetails {
  cancel: () => void;
  reason: string;
  source?: string;
  velocity: number;
}

/**
 * A trigger in a React view: what is held, and the props that bind a Piano
 * (`piano`) or a Pad (`pads`) to it. A key or pad a person strikes strikes the
 * trigger, its guard's refusal cancels the strike, what the agent or an engine
 * holds lights up, and the views stay out of the page agent's sight.
 */
export function useTrigger(trigger: Trigger) {
  const held = useSyncExternalStore(
    trigger.subscribe,
    trigger.held,
    trigger.held
  );
  const on = useCallback(
    (target: number | string, details: StrikeDetails) => {
      const origin = { reason: details.reason, source: details.source };
      if (!trigger.press(target, details.velocity, origin).ok) {
        details.cancel();
      }
    },
    [trigger]
  );
  const off = useCallback(
    (target: number | string, details: { reason: string }) => {
      trigger.release(target, { reason: details.reason });
    },
    [trigger]
  );
  return useMemo(() => {
    const { spec } = trigger;
    const named = { "aria-label": trigger.label, "data-agent-hidden": "" };
    const targets = held.map((each) => each.target);
    return {
      held,
      /** For a Piano: its keys, and what is held lit. */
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
      /** For a Pad grid: what is held lit. */
      pads:
        spec.kind === "pads"
          ? {
              ...named,
              activePads: targets as string[],
              onPadOff: off,
              onPadOn: on,
            }
          : undefined,
    };
  }, [held, off, on, trigger]);
}

/**
 * A transport in a React view: its state, a play button's and a loop
 * toggle's callbacks, each passing on who pressed it. The position moves
 * every frame, so it goes through `watchPosition` into the DOM, never React
 * state.
 */
export function useTransport(transport: Transport) {
  const state = useSyncExternalStore(
    transport.subscribe,
    transport.state,
    transport.state
  );
  const togglePlay = useCallback(
    (_: unknown, details: { source?: string }) => {
      const origin = { source: details.source };
      if (transport.state().playing) {
        transport.stop(origin);
      } else {
        transport.play(origin);
      }
    },
    [transport]
  );
  const toggleLoop = useCallback(
    (pressed: boolean, details: { source?: string }) => {
      const origin = { source: details.source };
      const { loop } = transport.state();
      if (pressed) {
        transport.loop(loop.start, loop.end, origin);
      } else {
        transport.loop(false, undefined, origin);
      }
    },
    [transport]
  );
  return { state, toggleLoop, togglePlay };
}

/**
 * A step sequence in a React view: the props that bind a Sequencer to it. A
 * cell a person toggles is one batch of edits, the guard's refusal cancels
 * it, what the agent adds shows, and the grid stays out of the page agent's
 * sight.
 */
export function useSequence(sequence: Sequence) {
  const items = useSyncExternalStore(
    sequence.subscribe,
    sequence.get,
    sequence.get
  );
  const onValueChange = useCallback(
    (
      pattern: boolean[][],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      const result = sequence.edit(stepEdits(sequence, pattern), origin);
      if (!result.ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  const onVelocityChange = useCallback(
    (
      velocities: number[][],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const { pattern } = stepGridOf(sequence);
      const origin = { reason: details.reason, source: details.source };
      const result = sequence.edit(
        stepEdits(sequence, pattern, velocities),
        origin
      );
      if (!result.ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  const selection = useSyncExternalStore(
    sequence.subscribe,
    sequence.selection,
    sequence.selection
  );
  const onNotesChange = useCallback(
    (
      notes: RollNote[],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (!sequence.edit(rollEdits(sequence, notes), origin).ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  const onSelectionChange = useCallback(
    (
      ids: readonly (number | string)[],
      details: { reason: string; source?: string }
    ) => {
      sequence.select(ids.map(String), {
        reason: details.reason,
        source: details.source,
      });
    },
    [sequence]
  );
  const onPointsChange = useCallback(
    (
      points: EnvelopePoint[],
      details: { cancel: () => void; reason: string; source?: string }
    ) => {
      const origin = { reason: details.reason, source: details.source };
      if (!sequence.edit(envelopeEdits(sequence, points), origin).ok) {
        details.cancel();
      }
    },
    [sequence]
  );
  return useMemo(() => {
    const { kind, length, range, step } = sequence.spec;
    const grid = stepGridOf(sequence);
    return {
      /** For an Envelope: the points in 0 to 1, on the sequence's grid. */
      envelope:
        kind === "points"
          ? {
              "aria-label": sequence.label,
              onValueChange: onPointsChange,
              snap: { x: step / length, y: 0 },
              value: envelopeOf(sequence),
            }
          : undefined,
      items,
      /** For a PianoRoll, inside a Timeline of `timeline`: the notes and the selection. */
      pianoRoll:
        kind === "notes"
          ? {
              maxPitch: range?.max,
              minPitch: range?.min,
              onSelectionChange,
              onValueChange: onNotesChange,
              selection,
              value: rollNotesOf(sequence),
            }
          : undefined,
      sequencer:
        kind === "steps"
          ? {
              "aria-label": sequence.label,
              "data-agent-hidden": "",
              onValueChange,
              onVelocityChange,
              rowLabels: grid.rows,
              value: grid.pattern,
              velocities: grid.velocities,
            }
          : undefined,
      /** For the Timeline around a PianoRoll: the sequence's length and grid, in beats. */
      timeline: { duration: length, snapStep: step },
    };
  }, [
    items,
    onNotesChange,
    onPointsChange,
    onSelectionChange,
    onValueChange,
    onVelocityChange,
    selection,
    sequence,
  ]);
}
