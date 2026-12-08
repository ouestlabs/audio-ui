import { describe, expect, it } from "bun:test";
import type { NumberParameter } from "@/engine/device";
import { createParameter } from "../parameter";
import { useChoice, useParameter } from ".";

const CUTOFF: NumberParameter = {
  default: 1000,
  id: "cutoff",
  label: "Cutoff",
  max: 20_000,
  min: 20,
  scale: "log",
  unit: "Hz",
};

describe("a parameter in a Svelte view", () => {
  it("gives the props of a knob, a fader and a field, read now", () => {
    const cutoff = createParameter(CUTOFF, { locale: "en" });
    const props = useParameter(cutoff);
    expect(props.current.control.value).toBe(1000);
    expect(props.current.field.unit).toBe("Hz");
    cutoff.set(2000, { reason: "input", source: "keyboard" });
    expect(props.current.control.value).toBe(2000);
    expect(props.current.travel.value).toBeCloseTo(cutoff.position());
  });

  it("puts a change of the view in the parameter, and a refusal cancels it", () => {
    const cutoff = createParameter(CUTOFF, { locale: "en" });
    cutoff.guard((_value, details) => details.cancel());
    let cancelled = false;
    useParameter(cutoff).current.control.onValueChange(3000, {
      cancel: () => {
        cancelled = true;
      },
      reason: "drag",
      source: "mouse",
    });
    expect(cutoff.get()).toBe(1000);
    expect(cancelled).toBe(true);
  });

  it("gives a choice's knob and segmented control, each following it", () => {
    const mode = createParameter({
      default: "a",
      id: "mode",
      kind: "choice",
      label: "Mode",
      options: [
        { label: "A", value: "a" },
        { label: "B", value: "b" },
      ],
    });
    const { segmented } = useChoice(mode);
    expect(segmented.current.value).toBe("a");
    mode.set("b", { reason: "input", source: "agent" });
    expect(segmented.current.value).toBe("b");
  });
});
