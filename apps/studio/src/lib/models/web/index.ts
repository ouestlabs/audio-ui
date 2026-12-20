import { decimalsOf } from "@ui-sdk/core/number";
import type { NumberParameter } from "@/lib/engine/device";
import {
  marksOf,
  numberScaleOf,
  positionOf,
  travelStepOf,
  valueAtPosition,
} from "@/lib/engine/device";
import {
  bindReset,
  bindTypedValue,
  typedValueOf,
} from "@/components/audio-ui/typed-value";
import type { TimeAxis } from "../axis";
import type { DeviceEnvelope } from "../device/envelope";
import { dragStep, viewStep } from "../gesture";
import type { ModelHistory } from "../history";
import {
  type ChangeOrigin,
  type Parameter,
  typedNumber,
  typedPosition,
} from "../parameter";
import {
  type RollNote,
  rollChange,
  rollNotesOf,
  type Sequence,
  stepChange,
  stepGridOf,
} from "../sequence";
import type { Trigger } from "../trigger";

/** What a custom element of audio/ui or ui-sdk reports with a change. */
interface ChangeEventDetail {
  reason?: string;
  source?: string;
  value: number | null;
}

/**
 * How an element takes the parameter: `"control"` its value on its scale (a
 * knob), `"travel"` its place from 0 to 1 (a fader, any control with no scale
 * of its own, a choice on a knob with a detent per option), `"field"` its
 * number in the parameter's unit and language (a `ui-number-input`).
 */
export type ParameterBinding = "control" | "field" | "travel";

/** The events an element reports a change and its end with: audio/ui's parts use the native names, ui-sdk's its own. */
const eventsOf = (element: Element) =>
  element.localName.startsWith("ui-")
    ? { change: "valuechange", commit: "valuecommit" }
    : { change: "input", commit: "change" };

/**
 * A field bound to a number: its number in the parameter's unit and language,
 * with as many decimals as its step has, as the React field writes them; a
 * value typed read as the parameter reads it; a double click on its name or
 * its unit returning it to the parameter's default. Returns how to unbind.
 */
function bindField(
  element: HTMLElement,
  parameter: Parameter,
  descriptor: NumberParameter
) {
  const target = element as HTMLElement & Record<string, unknown>;
  const format = {
    maximumFractionDigits: 6,
    minimumFractionDigits: decimalsOf(descriptor.step ?? 1),
    useGrouping: false,
  };
  Object.assign(target, {
    format,
    locale: parameter.locale,
    max: descriptor.max,
    min: descriptor.min,
    step: descriptor.step,
  });
  return [
    bindTypedValue(element, () =>
      typedValueOf({
        format,
        locale: parameter.locale,
        max: descriptor.max,
        min: descriptor.min,
        parse: (text) => typedNumber(parameter, text),
        unit: descriptor.unit,
        value: parameter.get() as number,
      })
    ),
    bindReset(element, () => ({
      defaultValue: descriptor.default,
      disabled: Boolean(target.disabled),
      onValueChange: (next, details) => {
        const origin = { reason: details.reason, source: details.source };
        if (!viewStep(parameter, origin, () => parameter.set(next, origin))) {
          details.cancel();
        }
      },
      onValueCommit: () => parameter.end(),
      value: parameter.get() as number,
    })),
  ];
}

/**
 * Binds a custom element to a parameter, in any page and any framework: it
 * shows the parameter's value whoever changes it, a drag on it is one gesture
 * of the parameter, the parameter's guard refuses its change, and it stays out
 * of the page agent's sight, since the agent reaches the parameter itself.
 * Returns how to unbind.
 */
export function bindParameter(
  element: HTMLElement,
  parameter: Parameter,
  as: ParameterBinding = "control"
): () => void {
  const { descriptor } = parameter;
  const travel = as === "travel";
  if (
    descriptor.kind === "toggle" ||
    (descriptor.kind === "choice" && !travel)
  ) {
    throw new Error(
      `${parameter.label} is a ${descriptor.kind}: bind a toggle to a switch, and a choice by its travel.`
    );
  }
  const target = element as HTMLElement & Record<string, unknown>;
  let stopField: (() => void)[] = [];
  if (travel) {
    // Its place from 0 to 1, the value there as its text; a choice a detent and a tick per option, its name typed read as the option.
    Object.assign(target, {
      defaultValue: positionOf(descriptor, descriptor.default),
      format: (position: number) =>
        parameter.display(valueAtPosition(descriptor, position)),
      max: 1,
      min: 0,
      parse: (text: string) => typedPosition(parameter, text),
      scale: "linear",
      step: travelStepOf(descriptor),
    });
    // A tick at each option's detent, so its positions show before it is turned: the element's mark parts, in its track where it has one.
    const marks = marksOf(descriptor);
    if (marks) {
      const tag = `${element.localName}-mark`;
      const host =
        element.querySelector(`${element.localName}-track`) ?? element;
      for (const old of host.querySelectorAll(`${tag}[data-generated]`)) {
        old.remove();
      }
      for (const position of marks) {
        const mark = document.createElement(tag);
        mark.setAttribute("value", String(position));
        mark.setAttribute("data-generated", "");
        host.appendChild(mark);
      }
    }
  } else if (descriptor.kind === "choice") {
    // Refused above: a choice is bound by its travel.
  } else if (as === "field") {
    stopField = bindField(element, parameter, descriptor);
  } else {
    // Its value on its scale; a reset returns it to the parameter's default.
    Object.assign(target, {
      defaultValue: descriptor.default,
      format: (value: number) => parameter.display(value),
      max: descriptor.max,
      min: descriptor.min,
      parse: (text: string) => typedNumber(parameter, text),
      scale: numberScaleOf(descriptor),
      step: descriptor.step,
    });
  }
  element.setAttribute("data-agent-hidden", "");

  const show = () => {
    target.value = travel ? parameter.position() : parameter.get();
  };
  show();
  const stop = parameter.subscribe(show);

  const events = eventsOf(element);
  const onChange = (event: Event) => {
    const { detail } = event as CustomEvent<ChangeEventDetail>;
    if (detail?.value === null || detail?.value === undefined) {
      return;
    }
    // The field's text is its own until it is committed; a value typed in a knob's or a fader's readout comes committed.
    if (as === "field" && detail.reason === "input-change") {
      return;
    }
    const origin = { reason: detail.reason, source: detail.source };
    // Held as it is checked: a callback loses what the check above knows of `detail`.
    const next = detail.value;
    const kept = viewStep(parameter, origin, () =>
      travel ? parameter.setPosition(next, origin) : parameter.set(next, origin)
    );
    if (!kept) {
      event.preventDefault();
      show();
    }
  };
  // A number typed in a field is the field's own until it is committed, whole: the parameter takes it then.
  const onCommit = (event: Event) => {
    const { detail } = event as CustomEvent<ChangeEventDetail>;
    const typed = detail?.value;
    if (
      as === "field" &&
      typeof typed === "number" &&
      typed !== parameter.get()
    ) {
      const origin = {
        reason: detail.reason ?? "commit",
        source: detail.source,
      };
      parameter.begin(origin);
      if (!parameter.set(typed, origin).ok) {
        show();
      }
    }
    parameter.end();
  };
  element.addEventListener(events.change, onChange);
  element.addEventListener(events.commit, onCommit);
  return () => {
    stop();
    for (const each of stopField) {
      each();
    }
    element.removeEventListener(events.change, onChange);
    element.removeEventListener(events.commit, onCommit);
  };
}

/**
 * Binds ui-sdk's `ui-toggle` to a toggle parameter: pressed while the
 * parameter is on, whoever changes it; a press sets it with its source, and
 * the guard's refusal cancels the press. It stays out of the page agent's
 * sight, since the agent reaches the parameter itself. Returns how to unbind.
 */
export function bindToggle(
  element: HTMLElement,
  parameter: Parameter
): () => void {
  if (parameter.descriptor.kind !== "toggle") {
    throw new Error(
      `${parameter.label} is no toggle: bind it to a knob, a fader or a field.`
    );
  }
  const target = element as HTMLElement & { pressed?: boolean };
  element.setAttribute("data-agent-hidden", "");
  const show = () => {
    target.pressed = parameter.get() === true;
  };
  show();
  const stop = parameter.subscribe(show);
  const onPressedChange = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: boolean;
    }>;
    const origin = { reason: detail.reason, source: detail.source };
    if (!parameter.set(detail.value, origin).ok) {
      event.preventDefault();
    }
  };
  element.addEventListener("pressedchange", onPressedChange);
  return () => {
    stop();
    element.removeEventListener("pressedchange", onPressedChange);
  };
}

/**
 * Binds ui-sdk's `ui-segmented-control` to a parameter that is one of a few,
 * an item per option by its value: it shows the option whoever chooses it, a
 * press chooses one, the guard's refusal cancels it, and it stays out of the
 * page agent's sight. Returns how to unbind.
 */
export function bindChoice(element: HTMLElement, parameter: Parameter) {
  if (parameter.descriptor.kind !== "choice") {
    throw new Error(
      `${parameter.label} is no choice: bind it to a knob, a fader or a field.`
    );
  }
  const target = element as HTMLElement & { value?: string | null };
  element.setAttribute("aria-label", parameter.label);
  element.setAttribute("data-agent-hidden", "");
  const show = () => {
    target.value = String(parameter.get());
  };
  show();
  const stop = parameter.subscribe(show);
  const onValueChange = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: string | null;
    }>;
    const origin = { reason: detail.reason, source: detail.source };
    if (detail.value === null || !parameter.set(detail.value, origin).ok) {
      event.preventDefault();
      queueMicrotask(show);
    }
  };
  element.addEventListener("valuechange", onValueChange);
  return () => {
    stop();
    element.removeEventListener("valuechange", onValueChange);
  };
}

/**
 * Binds a custom element of keys or pads (`audio-ui-piano`, `audio-ui-pad`)
 * to a trigger: a strike on it strikes the trigger, the guard's refusal
 * cancels it, and what is held lights up. Returns how to unbind.
 */
export function bindTrigger(element: HTMLElement, trigger: Trigger) {
  const target = element as HTMLElement & Record<string, unknown>;
  const { spec } = trigger;
  const notes = spec.kind === "notes";
  if (notes) {
    Object.assign(target, {
      maxPitch: spec.max,
      minPitch: spec.min,
      pitches: spec.pitches,
    });
  }
  element.setAttribute("data-agent-hidden", "");
  const show = () => {
    const lit = trigger.held().map((each) => each.target);
    target[notes ? "activeNotes" : "activePads"] = lit;
  };
  show();
  const stop = trigger.subscribe(show);
  const onStrike = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: number | string;
      velocity: number;
    }>;
    const struck = trigger.press(detail.value, detail.velocity, {
      reason: detail.reason,
      source: detail.source,
    });
    if (!struck.ok) {
      event.preventDefault();
    }
  };
  const onRelease = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      value: number | string;
    }>;
    trigger.release(detail.value, { reason: detail.reason });
  };
  const names = notes
    ? { off: "noteoff", on: "noteon" }
    : { off: "padoff", on: "padon" };
  element.addEventListener(names.on, onStrike);
  element.addEventListener(names.off, onRelease);
  return () => {
    stop();
    element.removeEventListener(names.on, onStrike);
    element.removeEventListener(names.off, onRelease);
  };
}

/** What a sequence view takes and reports: its value from the items, and the edits its value asks for. */
function sequenceViewOf(element: Element, sequence: Sequence) {
  const { range, step } = sequence.spec;
  if (element.localName === "audio-ui-piano-roll") {
    return {
      change: (value: unknown, origin: ChangeOrigin) =>
        rollChange(sequence, value as RollNote[], origin),
      fixed: {
        maxPitch: range?.max,
        // The shortest note an edit makes: the notes' step, whatever the grid shows.
        minLength: step,
        minPitch: range?.min,
        snapStep: step,
      },
      show: () => ({
        duration: sequence.length(),
        selection: sequence.selection(),
        value: rollNotesOf(sequence),
      }),
    };
  }
  return {
    change: (value: unknown, origin: ChangeOrigin) =>
      stepChange(sequence, value as boolean[][], undefined, origin),
    fixed: {},
    show: () => {
      const grid = stepGridOf(sequence);
      return { value: grid.pattern, velocities: grid.velocities };
    },
  };
}

/**
 * Binds a custom element of a sequence to it: `audio-ui-sequencer` to steps,
 * `audio-ui-piano-roll` to notes and their selection. An edit on it is one batch of the sequence's, the
 * guard's refusal cancels it, and what the agent changes shows. Returns how
 * to unbind.
 */
export function bindSequence(element: HTMLElement, sequence: Sequence) {
  const target = element as HTMLElement & Record<string, unknown>;
  const view = sequenceViewOf(element, sequence);
  Object.assign(target, view.fixed);
  element.setAttribute("data-agent-hidden", "");
  const show = () => {
    Object.assign(target, view.show());
  };
  show();
  const stop = sequence.subscribe(show);
  const onChange = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: unknown;
    }>;
    const result = view.change(detail.value, {
      reason: detail.reason,
      source: detail.source,
    });
    if (!result.ok) {
      event.preventDefault();
      show();
    }
  };
  const onSelect = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: (number | string)[];
    }>;
    sequence.select(detail.value.map(String), {
      reason: detail.reason,
      source: detail.source,
    });
  };
  // A step grid's velocities, drawn or typed: the steps stay as they are.
  const onVelocity = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason: string;
      source?: string;
      value: number[][];
    }>;
    const result = stepChange(
      sequence,
      stepGridOf(sequence).pattern,
      detail.value,
      { reason: detail.reason, source: detail.source }
    );
    if (!result.ok) {
      event.preventDefault();
      show();
    }
  };
  // A drag's commit ends the gesture its changes began: one step of undo.
  const onCommit = () => sequence.end();
  element.addEventListener("input", onChange);
  element.addEventListener("change", onCommit);
  element.addEventListener("selectionchange", onSelect);
  element.addEventListener("velocitychange", onVelocity);
  element.addEventListener("velocitycommit", onCommit);
  return () => {
    stop();
    element.removeEventListener("input", onChange);
    element.removeEventListener("change", onCommit);
    element.removeEventListener("selectionchange", onSelect);
    element.removeEventListener("velocitychange", onVelocity);
    element.removeEventListener("velocitycommit", onCommit);
  };
}

/**
 * Binds `audio-ui-timeline` to a time axis: the axis follows the element's
 * width, and the timeline's zoom stays between the fit and the closest zoom,
 * its grid and its snap following it. Returns how to unbind.
 */
export function bindTimeAxis(
  element: HTMLElement,
  axis: TimeAxis,
  step: number
) {
  const target = element as HTMLElement & Record<string, unknown>;
  const show = () => {
    const state = axis.state();
    Object.assign(target, {
      maxZoom: axis.maxZoom,
      minZoom: state.fit,
      snapStep: axis.snapStep(step),
      zoom: state.zoom,
    });
  };
  const observer = new ResizeObserver(() => axis.measure(element.clientWidth));
  observer.observe(element);
  axis.measure(element.clientWidth);
  show();
  const stop = axis.subscribe(show);
  const onZoom = (event: Event) => {
    const { detail } = event as CustomEvent<{ value: number }>;
    axis.zoomTo(detail.value);
  };
  element.addEventListener("zoomchange", onZoom);
  return () => {
    stop();
    observer.disconnect();
    element.removeEventListener("zoomchange", onZoom);
  };
}

/**
 * Binds `audio-ui-xypad` to two parameters, `x` across and `y` up, each on
 * its own travel and scale, by its own step: a drag is one gesture of both,
 * and one step of the `history` that tracks them, and either guard's refusal
 * cancels the point. Returns how to unbind.
 */
export function bindXY(
  element: HTMLElement,
  x: Parameter,
  y: Parameter,
  history?: Pick<ModelHistory, "batch">
) {
  const target = element as HTMLElement & Record<string, unknown>;
  Object.assign(target, {
    formatValue: (point: { x: number; y: number }) =>
      `${x.display(valueAtPosition(x.descriptor, point.x))} · ${y.display(valueAtPosition(y.descriptor, point.y))}`,
    getAriaValueText: (point: { x: number; y: number }) =>
      `${x.display(valueAtPosition(x.descriptor, point.x))}, ${y.display(valueAtPosition(y.descriptor, point.y))}`,
    maxX: 1,
    maxY: 1,
    minX: 0,
    minY: 0,
    stepX: travelStepOf(x.descriptor),
    stepY: travelStepOf(y.descriptor),
  });
  element.setAttribute("data-agent-hidden", "");
  const show = () => {
    target.value = { x: x.position(), y: y.position() };
  };
  show();
  const stops = [x.subscribe(show), y.subscribe(show)];
  const onChange = (event: Event) => {
    const { detail } = event as CustomEvent<{
      reason?: string;
      source?: string;
      value: { x: number; y: number };
    }>;
    const origin = { reason: detail.reason, source: detail.source };
    // Either refused, the point is: a gesture this step opened is closed, both axes put back.
    const moved = dragStep([x, y], origin, () => {
      const movedX = x.setPosition(detail.value.x, origin);
      const movedY = y.setPosition(detail.value.y, origin);
      return { ok: movedX.ok && movedY.ok };
    });
    if (!moved.ok) {
      event.preventDefault();
      show();
    }
  };
  const onCommit = () => {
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
  element.addEventListener("input", onChange);
  element.addEventListener("change", onCommit);
  return () => {
    for (const stop of stops) {
      stop();
    }
    element.removeEventListener("input", onChange);
    element.removeEventListener("change", onCommit);
  };
}

/**
 * Binds `audio-ui-envelope` to a device's envelope, as `useEnvelope` binds the
 * React one: its points drawn from the four parameters, a handle for each
 * point a person moves, named and read in their units, and none for its ends
 * or its segments. A point dragged, or moved by a key, sets its parameters on
 * their steps as one gesture, and one step of the `history` that tracks
 * them; a guard's refusal puts the points back. Returns how to unbind.
 */
export function bindEnvelope(
  element: HTMLElement,
  envelope: DeviceEnvelope,
  history?: Pick<ModelHistory, "batch">
) {
  const target = element as HTMLElement & Record<string, unknown>;
  const count = envelope.points().length;
  Object.assign(target, {
    formatValue: (_point: { x: number; y: number }, index: number) =>
      envelope.describe(index),
    getPointLabel: envelope.label,
    maxPoints: count,
    minPoints: count,
    movePoint: envelope.move,
  });
  element.setAttribute("aria-label", envelope.name);
  element.setAttribute("curves", "false");
  element.setAttribute("data-agent-hidden", "");
  const show = () => {
    target.value = envelope.points();
  };
  show();
  const stop = envelope.subscribe(show);
  const onChange = (event: Event) => {
    const { detail } = event as CustomEvent<{
      index?: number;
      reason: string;
      source?: string;
      value: { x: number; y: number }[];
    }>;
    if (!envelope.change(detail.value, detail)) {
      event.preventDefault();
      show();
    }
  };
  const onCommit = () => envelope.end(history);
  element.addEventListener("input", onChange);
  element.addEventListener("change", onCommit);
  return () => {
    stop();
    element.removeEventListener("input", onChange);
    element.removeEventListener("change", onCommit);
  };
}