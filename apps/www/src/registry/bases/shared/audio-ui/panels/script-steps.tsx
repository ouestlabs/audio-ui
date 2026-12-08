import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { pageAgent } from "@/models/agent";
import {
  createScriptModel,
  type Edits,
  type ScriptStep,
  stepsOf,
} from "@/registry/lib/editing/audio-editor";

/** What the steps read of a sound: its edits, and the marks of one of them over it. */
interface Scripted {
  edits: Pick<Edits, "get" | "subscribe">;
  /** Marks what the step at `index` sets over the sound; `null` takes the marks off. Whether there was such a step. */
  point: (index: number | null) => boolean;
}

/** A step of the script: its marks over the sound while it is pointed at, kept once it is pressed. */
function StepButton({
  index,
  point,
  pointed,
  sound,
  step,
}: {
  index: number;
  point: (index: number | null, source?: string) => number | null;
  pointed: number | null;
  sound: Scripted;
  step: ScriptStep;
}) {
  const show = useCallback(() => sound.point(index), [index, sound]);
  const back = useCallback(() => sound.point(pointed), [pointed, sound]);
  const press = useCallback(
    () => point(pointed === index ? null : index, "mouse"),
    [index, point, pointed]
  );
  return (
    <Button
      aria-pressed={pointed === index}
      className="font-mono text-xs"
      onBlur={back}
      onClick={press}
      onFocus={show}
      onPointerEnter={show}
      onPointerLeave={back}
      size="sm"
      title={step.words}
      variant={pointed === index ? "secondary" : "ghost"}
    >
      {step.call}
    </Button>
  );
}

/**
 * The script of the edits made to a sound, a step each, as audio.js runs it:
 * pointed at, by the pointer or the keys, a step's marks are over the sound;
 * pressed, they stay until it is pressed again. The page's agent points at
 * one through the `script` model. Nothing shows before the first edit.
 */
export function ScriptSteps({ sound }: { sound: Scripted }) {
  const edits = useSyncExternalStore(sound.edits.subscribe, sound.edits.get);
  const script = useMemo(() => createScriptModel(sound), [sound]);
  const pointed = useSyncExternalStore(
    script.model.subscribe,
    script.pointed,
    script.pointed
  );
  useEffect(() => pageAgent().register(script.model), [script]);
  const steps = useMemo(
    () => (edits.length ? stepsOf(sound) : []),
    [edits, sound]
  );
  if (!steps.length) {
    return null;
  }
  return (
    <ol
      aria-label="Script"
      className="flex shrink-0 gap-1 overflow-x-auto border-t px-3 py-2"
    >
      {steps.map((step, index) => (
        <li key={step.id}>
          <StepButton
            index={index}
            point={script.point}
            pointed={pointed}
            sound={sound}
            step={step}
          />
        </li>
      ))}
    </ol>
  );
}
