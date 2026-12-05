import { onScopeDispose, shallowRef } from "vue";
import {
  describePoint,
  type EnvelopePoint,
  envelopeEdits,
  envelopeOf,
  type RollNote,
  rollChange,
  rollNotesOf,
  type Sequence,
  stepEdits,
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
              onValueChange: (pattern: boolean[][], details: Details) => {
                if (
                  !sequence.edit(
                    stepEdits(sequence, pattern),
                    originOf(details)
                  ).ok
                ) {
                  details.cancel();
                }
              },
              onVelocityChange: (velocities: number[][], details: Details) => {
                const { pattern } = stepGridOf(sequence);
                if (
                  !sequence.edit(
                    stepEdits(sequence, pattern, velocities),
                    originOf(details)
                  ).ok
                ) {
                  details.cancel();
                }
              },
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
