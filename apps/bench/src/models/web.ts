import {
  numberScaleOf,
  type Parameter,
  valueAtPosition,
} from "@/models/parameter";

/** What a custom element of audio/ui or ui-sdk reports with a change. */
interface ChangeEventDetail {
  reason?: string;
  source?: string;
  value: number | null;
}

/**
 * How an element takes the parameter: `"control"` its value on its scale (a
 * knob), `"travel"` its place from 0 to 1 (a fader, any control with no scale
 * of its own), `"field"` its number in the parameter's unit and language (a
 * `ui-number-input`).
 */
export type ParameterBinding = "control" | "field" | "travel";

/** The events an element reports a change and its end with: audio/ui's parts use the native names, ui-sdk's its own. */
const eventsOf = (element: Element) =>
  element.localName.startsWith("ui-")
    ? { change: "valuechange", commit: "valuecommit" }
    : { change: "input", commit: "change" };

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
  if (descriptor.kind === "toggle" || descriptor.kind === "choice") {
    throw new Error(
      `${parameter.label} is a ${descriptor.kind}: bind it to a switch or a select.`
    );
  }
  const target = element as HTMLElement & Record<string, unknown>;
  const travel = as === "travel";
  Object.assign(target, {
    max: travel ? 1 : descriptor.max,
    min: travel ? 0 : descriptor.min,
    step: travel ? 0.001 : descriptor.step,
  });
  if (as === "field") {
    Object.assign(target, {
      format: { maximumFractionDigits: 6, useGrouping: false },
      locale: parameter.locale,
    });
  } else {
    Object.assign(target, {
      format: travel
        ? (position: number) =>
            parameter.display(valueAtPosition(descriptor, position))
        : (value: number) => parameter.display(value),
      scale: travel ? "linear" : numberScaleOf(descriptor),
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
    const detail = (event as CustomEvent<ChangeEventDetail>).detail;
    if (detail?.value === null || detail?.value === undefined) {
      return;
    }
    if (detail.reason === "input-change") {
      return;
    }
    const origin = { reason: detail.reason, source: detail.source };
    parameter.begin(origin);
    const result = travel
      ? parameter.setPosition(detail.value, origin)
      : parameter.set(detail.value, origin);
    if (!result.ok) {
      event.preventDefault();
      show();
    }
  };
  const onCommit = () => parameter.end();
  element.addEventListener(events.change, onChange);
  element.addEventListener(events.commit, onCommit);
  return () => {
    stop();
    element.removeEventListener(events.change, onChange);
    element.removeEventListener(events.commit, onCommit);
  };
}
